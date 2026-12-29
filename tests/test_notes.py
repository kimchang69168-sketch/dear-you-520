"""Exercise the real HTML downloads locally. No text goes to another app."""

import json
import subprocess
import os
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import parse_qs, unquote, urlsplit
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
        def record_request(request):
            if request.url.startswith("http"):
                self.network.append(request.url)

        self.request_listener = record_request
        self.page.on("request", record_request)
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
            page.click("#offline")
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
            self.assertFalse(page.is_visible("#hint-520"))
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
        self.assertIn("520 means", page.inner_text("#title"))
        self.assertIn("at the end", page.inner_text("#hint-520"))
        self.assertNotIn("I love you", page.inner_text("#panel"))

    def check_reply_note(self):
        page = self.page
        self.assertTrue(page.is_visible("#response"))
        self.assertEqual(page.locator("#meaning-520").count(), 1)
        note = page.inner_text("#meaning-520")
        for text in ("520 means", "I love you", "Mandarin", "wǔ èr líng", "我爱你", "wǒ ài nǐ"):
            self.assertIn(text, note)
        self.assertNotIn("Mandarin", page.input_value("#response"))
        self.assertTrue(page.evaluate("document.documentElement.scrollWidth <= innerWidth"))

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

    def test_sharing_the_app_excludes_the_draft(self):
        page = self.page
        page.fill("#from", "Private draft")
        page.fill("#email", "private@example.invalid")
        page.click("#share-app")
        public = "https://confess520.vercel.app/"
        self.assertEqual(page.input_value("#url"), public)
        self.assertFalse(page.is_visible("#email-setup"))
        page.click("#copy-link")
        self.assertEqual(page.evaluate("window.copied"), public)
        page.click("#done")
        self.assertEqual(page.input_value("#from"), "Private draft")
        page.click("#preview")
        self.assertFalse(page.is_visible("#share-app"))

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
            self.assertFalse(page.is_visible("#meaning-520"))
            page.click("#" + choice)
            self.check_reply_note()
            answer = page.input_value("#response")
            for part in ["Robin", "Mochi", expected]:
                self.assertIn(part, answer)
            self.assertIsNone(page.evaluate("window.shared"))
            page.click("#again")
        page.click("#yes")
        page.fill("#response", "Testing my own reply")
        page.click("#copy")
        self.assertEqual(page.evaluate("window.copied"), "Testing my own reply")
        self.assertIn("I love you", page.inner_text("#meaning-520"))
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


    def test_change_sums_and_theme(self):
        page = self.page
        page.click("#math")
        for bad in ["", "2+4", "3 / 0", "5", "5.00000000000000001 + 0", "bad", "1+()"]:
            page.fill("#sum-0", bad)
            self.assertTrue(page.is_disabled("#apply-sums"))
            self.assertTrue(page.is_visible("#hint-0"))
        for i, expr in enumerate(["10 / (1 + 1)", "(0.1+0.3)*5", "40 - 8 x 5"]):
            page.fill("#sum-" + str(i), expr)
        page.click("#apply-sums")
        page.click("#theme")
        page.click('[data-id="flower"]')
        page.click('[data-pattern="dots"]')
        page.fill("#color", "#345678")
        page.click("#apply-theme")
        page.get_by_text("For him", exact=True).click()
        page.click("#theme")
        page.click('[data-id="mail"]')
        page.click(".close")
        page.click("#preview")
        self.assertTrue(page.is_visible('#mascot [data-for="flower"]'))
        self.assertEqual(page.get_attribute("html", "data-pattern"), "dots")
        self.assertIn("#345678", page.get_attribute("html", "style"))
        self.assertIn("10 ÷", page.inner_text("#problem"))
        self.solve()
        self.assertIn("girlfriend", page.inner_text("#nickname-question"))
        page.fill("#nickname", "Bunny")
        page.click(".game button")
        page.click("#yes")
        page.click("#send-reply")
        self.assertIn("No email", page.inner_text("#result"))
        page.click("#back")
        page.fill("#from", "Lee")
        page.fill("#email", "offline@example.com")
        with page.expect_download() as downloaded:
            page.click("#offline")
        dest = Path(self.temp.name) / "custom.html"
        downloaded.value.save_as(dest)
        self.assertNotIn("offline@example.com", dest.read_text(encoding="utf-8"))
        page.goto(dest.as_uri())
        self.assertTrue(page.is_visible('#mascot [data-for="flower"]'))
        self.assertIn("10 ÷", page.inner_text("#problem"))
        self.solve()

    def test_shared_link_email_and_failure_recovery(self):
        page = self.page
        host = "https://confess520.vercel.app/"
        app = Path(__file__).resolve().parents[1] / "dist" / "index.html"
        calls = []
        self.network.clear()
        page.remove_listener("request", self.request_listener)

        def intercept(route):
            request = route.request
            if request.url == host:
                route.fulfill(path=app, content_type="text/html; charset=utf-8")
            elif request.url.startswith("https://formsubmit.co/ajax/"):
                if request.method == "OPTIONS":
                    route.fulfill(status=204, headers={
                        "Access-Control-Allow-Origin": "*",
                        "Access-Control-Allow-Methods": "POST",
                        "Access-Control-Allow-Headers": "content-type",
                    })
                    return
                calls.append((request.url, json.loads(request.post_data)))
                route.fulfill(
                    status=200,
                    headers={"Access-Control-Allow-Origin": "*"},
                    json={"success": "false" if len(calls) == 2 else "true"},
                )
            else:
                self.network.append(request.url)
                route.abort()

        page.route("**/*", intercept)
        page.goto(host)
        page.fill("#from", "O’Neal & 明")
        page.fill("#email", "not-an-email")
        page.click("#compose [type=submit]")
        self.assertTrue(page.is_visible("#error"))
        page.fill("#email", "letters+520@example.com")
        page.click("#edit")
        page.fill("#message", "Hi! 💌 <3")
        page.click("#apply")
        page.click("#math")
        page.fill("#sum-0", "15-10")
        page.click("#apply-sums")
        page.click("#theme")
        page.click('[data-id="mail"]')
        page.click('[data-pattern="plain"]')
        page.click("#apply-theme")
        page.click("#compose [type=submit]")
        url = page.input_value("#url")
        self.assertTrue(url.startswith(host + "#note="))
        self.assertTrue(page.is_visible("#copy-link"))
        self.assertEqual(page.inner_text("#setup-address"), "letters+520@example.com")
        page.click("#copy-link")
        self.assertEqual(url, page.evaluate("window.copied"))
        self.assertEqual(len(calls), 0)
        page.click("#activate")
        page.wait_for_selector("#activate", state="hidden")
        self.assertEqual(len(calls), 1)
        self.assertNotIn("Answer", calls[0][1])
        self.assertNotIn("Hi!", str(calls))
        self.assertEqual(page.input_value("#url"), url)
        page.click("#done")
        page.click("#compose [type=submit]")
        self.assertTrue(page.is_visible("#url"))
        page.goto("about:blank")
        page.goto(url)
        self.assertFalse(page.is_visible("#compose"))
        self.assertTrue(page.is_visible('#mascot [data-for="mail"]'))
        self.assertEqual(page.get_attribute("html", "data-pattern"), "plain")
        self.assertIn("15−10", page.inner_text("#problem"))
        self.solve()
        page.fill("#nickname", "Sunny")
        page.click(".game button")
        self.assertEqual(page.inner_text("#signature"), "O’Neal & 明")
        self.assertEqual(page.inner_text("#words"), "Hi! 💌 <3")
        for choice, label in [("yes", "Yes"), ("time", "I need time"), ("no", "No")]:
            page.click("#" + choice)
            self.check_reply_note()
            self.assertEqual(page.inner_text("#decision"), label)
            self.assertEqual(len(calls), 1)
            if choice != "no":
                page.click("#again")
        page.click("#send-reply")
        page.wait_for_selector("#fallback")
        self.check_reply_note()
        self.assertIn("couldn’t confirm", page.inner_text("#status"))
        self.assertTrue(page.is_visible("#open-email"))
        self.assertFalse(page.is_visible("#result"))
        page.fill("#response", "Thank you for telling me.")
        self.assertEqual(
            parse_qs(urlsplit(page.get_attribute("#open-email", "href")).query)["body"],
            ["No\r\n\r\nThank you for telling me."],
        )
        page.click("#send-reply")
        page.wait_for_selector("#result")
        self.assertIn("I love you", page.inner_text("#meaning-520"))
        self.assertEqual(len(calls), 3)
        address, fields = calls[-1]
        self.assertEqual(address, "https://formsubmit.co/ajax/letters%2B520@example.com")
        self.assertEqual(fields["Answer"], "No")
        self.assertEqual(fields["message"], "Thank you for telling me.")
        self.assertNotIn("Mandarin", str(fields))
        self.assertNotIn("#note", str(fields))
        self.assertNotIn("Hi!", str(fields))
        self.assertFalse(page.is_visible("#send-reply"))
        page.goto("about:blank")
        page.goto(host + "#note=broken")
        self.assertIn("incomplete", page.inner_text("#title"))
        self.assertEqual(len(calls), 3)


    def test_outage_and_email_drafts(self):
        page = self.page
        host = "https://confess520.vercel.app/"
        app = Path(__file__).resolve().parents[1] / "dist" / "index.html"
        page.remove_listener("request", self.request_listener)
        calls = []

        def intercept(route):
            req = route.request
            if req.url == host:
                return route.fulfill(path=app, content_type="text/html; charset=utf-8")
            if not req.url.startswith("https://formsubmit.co/ajax/"):
                self.network.append(req.url)
                return route.abort()
            headers = {"Access-Control-Allow-Origin": "*",
                       "Access-Control-Allow-Methods": "POST",
                       "Access-Control-Allow-Headers": "content-type"}
            if req.method == "OPTIONS":
                return route.fulfill(status=204, headers=headers)
            fields = json.loads(req.post_data)
            calls.append(fields)
            if fields.get("Answer") == "No":
                return route.fulfill(headers=headers, json={
                    "success": "true", "message": "Please activate your form."
                })
            if fields.get("Answer") == "I need time":
                return route.abort("failed")
            return route.fulfill(status=521, headers=headers, body="error code: 521")

        page.route("**/*", intercept)
        page.goto(host)
        page.fill("#from", "Jamie")
        address = "letters+520@example.invalid"
        page.fill("#email", address)
        page.click("#compose [type=submit]")
        self.assertEqual(calls, [])
        url = page.input_value("#url")
        self.assertTrue(url.startswith(host + "#note="))
        self.assertEqual(page.evaluate("document.activeElement.id"), "copy-link")
        page.click("#activate")
        page.wait_for_function("document.querySelector('#setup-status').textContent.includes('still works')")
        page.click("#copy-link")
        self.assertEqual(page.evaluate("window.copied"), url)
        self.assertEqual(len(calls), 1)
        page.goto("about:blank")
        page.goto(url)
        self.solve()
        page.fill("#nickname", "Honey")
        page.click(".game button")
        page.set_viewport_size({"width": 320, "height": 640})

        for choice, label in (("yes", "Yes"), ("no", "No"), ("time", "I need time")):
            page.click("#" + choice)
            self.assertFalse(page.is_visible("#fallback"))
            page.click("#send-reply")
            page.wait_for_selector("#open-email")
            self.assertFalse(page.is_visible("#result"))
            self.assertEqual(page.inner_text("#destination"), address)
            self.assertEqual(calls[-1]["Answer"], label)
            if choice == "no":
                self.assertIn("activation", page.inner_text("#status"))
            else:
                self.assertIn("couldn’t confirm", page.inner_text("#status"))
            self.check_reply_note()
            page.fill("#response", "")
            blank_url = urlsplit(page.get_attribute("#open-email", "href"))
            self.assertEqual(parse_qs(blank_url.query)["body"], [label])
            text = "💌 明 & 5+2=7? #1\nPlease keep this private &bcc=x@example.invalid"
            page.fill("#response", text)
            draft = urlsplit(page.get_attribute("#open-email", "href"))
            self.assertEqual(draft.scheme, "mailto")
            self.assertEqual(unquote(draft.path), address)
            self.assertEqual(draft.fragment, "")
            self.assertEqual(parse_qs(draft.query), {
                "subject": [calls[-1]["_subject"]],
                "body": [label + "\r\n\r\n" + text.replace("\n", "\r\n")],
            })
            # Exercise the click while preventing any external mail application from opening.
            page.locator("#open-email").evaluate(
                "a => a.addEventListener('click', e => e.preventDefault())"
            )
            page.click("#open-email")
            self.assertTrue(page.is_visible("#manual-done"))
            self.assertFalse(page.is_visible("#result"))
            page.click("#copy")
            self.assertEqual(page.evaluate("window.copied"), label + "\n\n" + text)
            if choice != "time":
                page.click("#again")
        page.click("#manual-done")
        self.assertNotIn("FormSubmit accepted", page.inner_text("#result"))
        self.assertEqual(len(calls), 4)

    def test_photo_theme_offline_and_all_preview_endings(self):
        page = self.page
        page.fill("#from", "Jo")
        page.click("#theme")
        page.click("#my-photo")
        page.set_input_files("#photo-file", {
            "name": "broken.jpg", "mimeType": "image/jpeg", "buffer": b"broken"
        })
        page.wait_for_selector("#photo-status:not(:empty)")
        self.assertTrue(page.is_disabled("#apply-theme"))
        root = Path(__file__).resolve().parents[1]
        page.set_input_files("#photo-file", root / "assets/bear.webp")
        page.wait_for_selector("#photo-settings")
        for layout in ["background", "frame", "both"]:
            page.click(f'[data-layout="{layout}"]')
            self.assertEqual(page.is_visible("#snapshot"), layout != "background")
            self.assertEqual(page.is_visible("#backdrop"), layout != "frame")
        page.fill("#photo-zoom", "150")
        page.focus("#photo-position")
        page.keyboard.press("ArrowLeft")
        page.click("#apply-theme")
        page.click("#theme")
        page.click("#remove-photo")
        page.click(".close")
        self.assertTrue(page.is_visible("#snapshot"))
        page.click("#preview")
        self.solve()
        page.fill("#nickname", "Sunny")
        page.click(".game button")
        for choice, words in [("yes", "first date"), ("no", "courage"), ("time", "room")]:
            page.click("#" + choice)
            self.check_reply_note()
            page.click("#send-reply")
            self.assertIn(words, page.inner_text("#comfort"))
            self.assertIn("May 20", page.inner_text("#meaning-520"))
            self.assertIn("I love you", page.inner_text("#meaning-520"))
            self.assertIn("No email", page.inner_text("#result"))
            page.click("#another")
            self.assertFalse(page.is_visible("#meaning-520"))
        page.click("#back")
        with page.expect_download() as dl:
            page.click("#offline")
        path = Path(self.temp.name) / "photo.html"
        dl.value.save_as(path)
        page.goto(path.as_uri())
        self.assertTrue(page.is_visible("#snapshot"))
        self.assertTrue(page.is_visible("#backdrop"))
        self.assertTrue(page.get_attribute("#snapshot img","src").startswith("data:image/jpeg;"))
        self.assertIn("scale(1.5)", page.get_attribute("#snapshot img","style"))
        self.assertIn("45%", page.get_attribute("#snapshot img","style"))
        self.solve()

    def test_private_photo_storage(self):
        root = Path(__file__).resolve().parents[1]
        server = subprocess.Popen(
            ["node", "tests/preview.mjs", "0"], cwd=root,
            stdout=subprocess.PIPE, text=True,
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0)
        )
        self.addCleanup(server.stdout.close)
        self.addCleanup(server.wait)
        self.addCleanup(server.terminate)
        host = server.stdout.readline().strip()
        self.assertTrue(host.startswith("http://127.0.0.1:"))
        page = self.page
        page.remove_listener("request", self.request_listener)
        page.goto(host)
        page.fill("#from", "Sam")
        page.fill("#email", "sam@example.invalid")
        page.click("#theme")
        page.click("#my-photo")
        page.set_input_files("#photo-file", root / "docs/artwork/bunny.png")
        page.wait_for_selector("#photo-settings")
        page.click("#apply-theme")
        with page.expect_response(host + "photos") as response:
            page.click("#compose [type=submit]")
        self.assertEqual(201,response.value.status)
        url = page.input_value("#url")
        self.assertLess(len(url), 1000)
        metadata = response.value.json()
        self.assertNotIn(metadata["receipt"], url)
        endpoint = host + "photos/" + metadata["id"]
        stored = page.request.get(endpoint).body()
        self.assertNotIn(b"JFIF", stored[:32])
        self.assertEqual(403,page.request.delete(endpoint).status)
        guest = self.browser.new_page()
        self.addCleanup(guest.close)
        guest.set_default_timeout(4000)
        guest.goto(host + "#" + url.split("#")[1])
        guest.wait_for_selector("#answer")
        self.assertEqual(
            page.get_attribute("#snapshot img","src"),
            guest.get_attribute("#snapshot img","src")
        )
        page.once("dialog", lambda dialog: dialog.accept())
        page.click("#delete-upload")
        page.wait_for_function("document.querySelector('#dialog-title').innerText === 'Photo deleted'")
        guest.reload()
        guest.wait_for_selector("#answer")
        self.assertFalse(guest.is_visible("#snapshot"))
        self.assertTrue(guest.is_visible("#mascot"))


if __name__ == "__main__":
    unittest.main(verbosity=2)
