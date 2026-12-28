"""Exercise the real HTML downloads locally. No text goes to another app."""

import os
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from playwright.sync_api import sync_playwright


EDITOR = (Path(__file__).resolve().parents[1] / "dist" / "index.html").as_uri()


class Notes(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.playwright = sync_playwright().start()
        cls.browser = cls.playwright.chromium.launch(
            channel=os.environ.get("BROWSER_CHANNEL", "chrome"), headless=True
        )

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.playwright.stop()

    def setUp(self):
        self.temp = TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.errors = []
        self.network = []
        self.page = self.browser.new_page(
            viewport={"width": 390, "height": 844}, reduced_motion="reduce"
        )
        self.addCleanup(self.page.close)
        self.page.set_default_timeout(3500)
        self.page.on("pageerror", lambda err: self.errors.append(str(err)))
        self.page.on(
            "request",
            lambda req: self.network.append(req.url) if req.url.startswith("http") else None,
        )
        # Stub the OS integrations so tests never write to the system clipboard or send.
        self.page.add_init_script("""
            Object.defineProperty(navigator, "share", {configurable:true,
              value:async data => {window.shared = data.text}});
            Object.defineProperty(navigator, "clipboard", {configurable:true,
              value:{writeText: async text => {window.copied = text}}});
        """)
        self.page.goto(EDITOR)

    def tearDown(self):
        self.assertEqual([], self.errors)
        self.assertEqual([], self.network)

    def export(self, sender, gender):
        page = self.page
        page.fill("#from", sender)
        page.get_by_text("For " + gender, exact=True).click()
        with page.expect_download() as download:
            page.click("#compose button[type=submit]")
        dest = Path(self.temp.name) / "received.html"
        download.value.save_as(dest)
        self.assertLess(dest.stat().st_size, 400_000)
        page.goto(dest.as_uri())
        self.assertEqual(page.locator("#compose, #builder, #back, #guide").count(), 0)
        self.assertEqual(page.locator("#mascot img").count(), 1)
        self.assertEqual(page.locator("#mascot img").get_attribute("data-for"), gender)
        self.assertTrue(page.evaluate('document.querySelector("#mascot img").naturalWidth>0'))

    def solve(self, retry=False):
        page = self.page
        for position, right in enumerate("520"):
            if retry:
                for wrong in ["", " ", "99", right + "!", "1"]:
                    page.fill("#answer", wrong)
                    page.press("#answer", "Enter")
                    self.assertTrue(page.locator("#error").is_visible())
                    self.assertEqual(page.locator(".solved").count(), position)
                    self.assertFalse(page.locator("#nickname").is_visible())
            page.fill("#answer", right)
            page.press("#answer", "Enter")
        self.assertEqual("".join(page.locator(".solved b").all_inner_texts()), "520")

    def test_name_preview_and_editor(self):
        page = self.page
        page.fill("#from", " ")
        page.click(".button")
        self.assertTrue(page.is_visible("#error"))
        page.fill("#from", "Jo")
        page.click("#guide")
        page.click("#done")
        page.click("#sound")
        self.assertEqual(page.locator("#sound").get_attribute("aria-pressed"), "true")
        page.click("#sound")
        page.click("#edit")
        page.fill("#message", "A custom note")
        page.click("#apply")
        page.click("#preview")
        self.assertTrue(page.is_visible("#answer"))
        page.click("#back")
        self.assertEqual(page.input_value("#from"), "Jo")
        page.click("#edit")
        self.assertEqual(page.input_value("#message"), "A custom note")
        page.click("#reset")
        self.assertNotEqual(page.input_value("#message"), "A custom note")

    def test_math_and_all_three_choices(self):
        page = self.page
        self.export("Robin", "her")
        self.solve(retry=True)
        self.assertIn("boyfriend", page.inner_text("#nickname-question"))
        page.fill("#nickname", "   ")
        page.click("form button")
        self.assertTrue(page.is_visible("#error"))
        page.fill("#nickname", "Sunny")
        page.click("form button")
        self.assertEqual(page.inner_text("#title"), "Will you be mine?")
        self.assertEqual(page.inner_text("#signature"), "Robin")
        page.click("#change")
        self.assertEqual(page.input_value("#nickname"), "Sunny")
        page.fill("#nickname", "Mochi")
        page.click("form button")
        self.assertEqual(page.inner_text("#sweet"), "Mochi")
        for choice, expected in [("no", "no,"), ("time", "time to think"), ("yes", "Yes,")]:
            page.click("#" + choice)
            answer = page.input_value("#response")
            for part in ["Robin", "Mochi", expected]:
                self.assertIn(part, answer)
            self.assertIsNone(page.evaluate("window.shared"))
            page.click("#again")
        page.click("#yes")
        page.fill("#response", "Testing my own reply")
        page.click("#copy")
        self.assertEqual(page.evaluate("window.copied"), "Testing my own reply")
        page.click("#share")
        self.assertEqual(page.evaluate("window.shared"), "Testing my own reply")

    def test_special_characters_layout_and_copy_fallback(self):
        page = self.page
        sender = "O’Neal & 何 <3"
        text = "A surprise </script> & a second line\n💌"
        page.click("#edit")
        page.fill("#message", text)
        page.click("#apply")
        self.export(sender, "him")
        page.evaluate("delete navigator.share; Object.defineProperty(navigator, 'share', {value:undefined})")
        self.solve()
        self.assertIn("girlfriend", page.inner_text("#nickname-question"))
        page.fill("#nickname", "Honey <3")
        page.click(".game button")
        self.assertEqual(page.inner_text("#signature"), sender)
        self.assertEqual(page.inner_text("#words"), text)
        for width in (320, 375, 430, 760, 1024, 1440):
            page.set_viewport_size({"width": width, "height": 740})
            self.assertTrue(page.evaluate("document.documentElement.scrollWidth <= innerWidth"))
        page.click("#no")
        self.assertFalse(page.is_visible("#share"))
        page.click("#copy")
        self.assertIn("Honey <3", page.evaluate("window.copied"))
        page.fill("#response", " ")
        page.click("#copy")
        self.assertIn("first", page.inner_text("#status"))


if __name__ == "__main__":
    unittest.main(verbosity=2)
