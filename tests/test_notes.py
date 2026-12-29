"""Exercise the real HTML downloads locally. No text goes to another app."""

import base64
import json
import subprocess
import os
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import parse_qs, unquote, urlsplit
import unittest

from playwright.sync_api import sync_playwright


EDITOR = (Path(__file__).resolve().parents[1] / "dist" / "index.html").as_uri()
HOST = "https://confess520.vercel.app/"
KEY = "example-form-key-520-only"
API = "https://silentforms.com/api/submit"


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
        page.click("#share-app")
        public = "https://confess520.vercel.app/"
        self.assertEqual(page.input_value("#url"), public)
        self.assertFalse(page.is_visible("#delivery-summary"))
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
        with page.expect_download() as downloaded:
            page.click("#offline")
        dest = Path(self.temp.name) / "custom.html"
        downloaded.value.save_as(dest)
        self.assertNotIn("connect-submit", dest.read_text(encoding="utf-8"))
        page.goto(dest.as_uri())
        self.assertTrue(page.is_visible('#mascot [data-for="flower"]'))
        self.assertIn("10 ÷", page.inner_text("#problem"))
        self.solve()

    def mock_silentforms(self):
        page = self.page
        page.remove_listener("request", self.request_listener)
        self.calls = []
        self.responses = []
        app = Path(__file__).resolve().parents[1] / "dist" / "index.html"

        def intercept(route):
            req = route.request
            if req.url == HOST:
                return route.fulfill(path=app, content_type="text/html; charset=utf-8")
            if req.url != API:
                self.network.append(req.url)
                return route.abort()
            headers = {"Access-Control-Allow-Origin": "*",
                       "Access-Control-Allow-Methods": "POST",
                       "Access-Control-Allow-Headers": "content-type"}
            if req.method == "OPTIONS":
                return route.fulfill(status=204, headers=headers)
            self.calls.append(req.post_data_json)
            code = self.responses.pop(0) if self.responses else 200
            if code == "offline":
                return route.abort("failed")
            if code == "rejected":
                return route.fulfill(status=200, headers=headers, json={"status": "error", "success": False})
            ok = code == 200
            return route.fulfill(status=code, headers=headers, json={
                "status": "success" if ok else "error", "success": ok, "ok": ok,
            })

        page.route("**/*", intercept)
        page.goto(HOST)

    def connect(self, backup="", remember=True):
        page = self.page
        page.click("#inbox")
        self.assertEqual(page.get_attribute("#get-key", "href"), "https://silentforms.com/get-access-key")
        page.fill("#form-key", KEY)
        page.set_checked("#remember", remember)
        if backup:
            page.click("summary")
            page.fill("#backup-email", backup)
        page.click("#connect-submit")
        page.wait_for_selector("#inbox.connected")

    def open_reply(self, url):
        page = self.page
        page.goto("about:blank")
        page.goto(url)
        self.solve()
        page.fill("#nickname", "Honey")
        page.click(".game button")

    def test_shared_link_email_and_failure_recovery(self):
        self.mock_silentforms()
        page = self.page
        page.fill("#from", "O’Neal & 明")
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
        # First creation continues directly to the copy button after connecting.
        page.click("#compose [type=submit]")
        self.assertEqual(len(self.calls), 0)
        page.fill("#form-key", "not-an-email@example.invalid")
        page.click("#connect-submit")
        self.assertIn("public access key", page.inner_text("#setup-status"))
        self.assertEqual(len(self.calls), 0)
        page.fill("#form-key", KEY)
        self.responses = [403]
        page.click("#connect-submit")
        page.wait_for_function("document.querySelector('#setup-status').textContent.includes('rejected')")
        self.assertFalse(page.is_visible("#url"))
        self.assertIsNone(page.evaluate("localStorage.getItem('dear-you:silentforms-v1')"))
        page.click("#connect-submit")
        url = page.input_value("#url")
        self.assertTrue(url.startswith(HOST + "#note="))
        self.assertTrue(page.is_visible("#copy-link"))
        self.assertEqual(page.evaluate("document.activeElement.id"), "copy-link")
        page.click("#copy-link")
        self.assertEqual(url, page.evaluate("window.copied"))
        self.assertEqual(len(self.calls), 2)
        self.assertNotIn("Answer", self.calls[-1])
        self.assertNotIn("Hi!", str(self.calls))
        page.click("#done")
        page.click("#compose [type=submit]")
        self.assertEqual(url, page.input_value("#url"))
        self.assertEqual(len(self.calls), 2)
        self.open_reply(url)
        self.assertTrue(page.is_visible('#mascot [data-for="mail"]'))
        self.assertEqual(page.get_attribute("html", "data-pattern"), "plain")
        self.assertEqual(page.inner_text("#signature"), "O’Neal & 明")
        self.assertEqual(page.inner_text("#words"), "Hi! 💌 <3")
        page.click("#no")
        self.responses = ["rejected", 429]
        page.click("#send-reply")
        page.wait_for_selector("#fallback")
        self.assertIn("couldn’t confirm", page.inner_text("#status"))
        self.assertFalse(page.is_visible("#open-email"))
        self.assertFalse(page.is_visible("#result"))
        page.fill("#response", "Thank you for telling me.")
        page.click("#send-reply")
        page.wait_for_function("document.querySelector('#status').textContent.includes('wait a minute')")
        self.assertEqual(page.input_value("#response"), "Thank you for telling me.")
        page.click("#send-reply")
        page.wait_for_selector("#result")
        self.assertIn("SilentForms accepted", page.inner_text("#result"))
        self.assertIn("I love you", page.inner_text("#meaning-520"))
        self.assertEqual(len(self.calls), 5)
        fields = self.calls[-1]
        self.assertEqual(fields["accessKey"], KEY)
        self.assertEqual(fields["Answer"], "No")
        self.assertEqual(fields["message"], "Thank you for telling me.")
        for private in ("Mandarin", "#note", "Hi!", "O’Neal", "15-10"):
            self.assertNotIn(private, str(fields))
        self.assertFalse(page.is_visible("#send-reply"))
        page.goto("about:blank")
        page.goto(HOST + "#note=broken")
        self.assertIn("incomplete", page.inner_text("#title"))
        self.assertEqual(len(self.calls), 5)

    def test_connected_inbox_and_direct_answers(self):
        self.mock_silentforms()
        page = self.page
        self.connect()
        self.assertEqual(len(self.calls), 1)
        page.reload()
        self.assertTrue(page.is_visible("#inbox.connected"))
        page.fill("#from", "Jamie")
        page.click("#compose [type=submit]")
        url = page.input_value("#url")
        self.assertEqual(len(self.calls), 1)
        for choice, label, words in (("yes", "Yes", "first date"), ("no", "No", "courage"),
                                     ("time", "I need time", "room")):
            self.open_reply(url)
            page.click("#" + choice)
            self.check_reply_note()
            self.assertEqual(page.inner_text("#decision"), label)
            self.assertFalse(page.is_visible("#open-email"))
            before = len(self.calls)
            page.fill("#response", "" if choice == "time" else "Edited 💌")
            page.evaluate("() => {for(let i=0;i<2;i++) document.querySelector('#send-reply').click()}")
            page.wait_for_selector("#result")
            self.assertEqual(len(self.calls), before + 1)
            body = self.calls[-1]
            self.assertEqual(body["Answer"], label)
            self.assertIn(words, body["From Dear You"])
            self.assertEqual(body["from_name"], "Dear You")
            self.assertEqual(body["accessKey"], KEY)
            self.assertEqual(body.get("message"), None if choice == "time" else "Edited 💌")
            self.assertEqual(page.url, url)
            self.assertFalse(page.is_visible("#open-email"))
        page.goto("about:blank")
        page.goto(HOST)
        page.click("#inbox")
        page.click("#disconnect")
        page.reload()
        self.assertFalse(page.is_visible("#inbox.connected"))

    def test_optional_backup_and_private_exports(self):
        self.mock_silentforms()
        page = self.page
        address = "letters+520@example.invalid"
        self.connect(address, remember=False)
        self.assertIsNone(page.evaluate("localStorage.getItem('dear-you:silentforms-v1')"))
        page.fill("#from", "Jamie")
        page.click("#share-app")
        self.assertEqual(page.input_value("#url"), HOST)
        page.click("#done")
        with page.expect_download() as dl:
            page.click("#offline")
        path = Path(self.temp.name) / "private.html"
        dl.value.save_as(path)
        for private in (address, KEY):
            self.assertNotIn(private, path.read_text(encoding="utf-8"))
        page.click("#done")
        page.click("#compose [type=submit]")
        self.open_reply(page.input_value("#url"))
        page.set_viewport_size({"width": 320, "height": 640})
        self.responses = [503, 403, "offline"]
        for choice, label in (("yes", "Yes"), ("no", "No"), ("time", "I need time")):
            page.click("#" + choice)
            self.assertFalse(page.is_visible("#fallback"))
            page.click("#send-reply")
            page.wait_for_selector("#open-email")
            self.assertFalse(page.is_visible("#result"))
            self.assertEqual(page.inner_text("#destination"), address)
            self.assertEqual(self.calls[-1]["Answer"], label)
            self.assertNotIn(address, str(self.calls))
            self.assertIn("unavailable" if choice == "no" else "couldn’t confirm", page.inner_text("#status"))
            self.check_reply_note()
            text = "💌 明 & 5+2=7? #1\nPlease keep this private &bcc=x@example.invalid"
            page.fill("#response", text)
            draft = urlsplit(page.get_attribute("#open-email", "href"))
            self.assertEqual(draft.scheme, "mailto")
            self.assertEqual(unquote(draft.path), address)
            self.assertEqual(draft.fragment, "")
            self.assertEqual(parse_qs(draft.query), {
                "subject": [self.calls[-1]["subject"]],
                "body": [label + "\r\n\r\n" + text.replace("\n", "\r\n")],
            })
            page.click("#copy")
            self.assertEqual(page.evaluate("window.copied"), label + "\n\n" + text)
            if choice != "time":
                page.click("#again")
        page.click("#manual-done")
        self.assertNotIn("SilentForms accepted", page.inner_text("#result"))
        self.assertEqual(len(self.calls), 4)

    def test_old_links_do_not_use_a_saved_inbox(self):
        self.mock_silentforms()
        self.connect()
        old = [1, "Jo", "her", "hello", ["3+2", "1+1", "1-1"], "her",
               "#ff91a9", "checks", "jo@example.invalid"]
        def link(data):
            return HOST + "#note=" + base64.urlsafe_b64encode(json.dumps(data).encode()).decode().rstrip("=")
        self.open_reply(link(old))
        page = self.page
        page.click("#no")
        self.assertTrue(page.is_visible("#open-email"))
        self.assertFalse(page.is_visible("#send-reply"))
        self.assertIn(old[-1], page.get_attribute("#open-email", "href"))
        page.goto("about:blank")
        page.goto(link([3] + old[1:] + ["https://example.invalid"]))
        self.assertIn("incomplete", page.inner_text("#title"))
        self.assertEqual(len(self.calls), 1)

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
        page.evaluate("key => localStorage.setItem('dear-you:silentforms-v1', JSON.stringify({key, backup:''}))", KEY)
        page.reload()
        page.fill("#from", "Sam")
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
