"""Persian copy: tests for the Persian UI (translation layer, RTL, language switch).

Run from Code_fa/:  python -m pytest tests -q
"""
import pytest

DEM_BUILD = "#build=astrape,overmind,deus_ex_machina&dop=1"
GOC_BUILD = "#build=astrape,blaster,gate_of_creation,avatar,brandish&dop=1"
TABS = ("#nav-combinator", "#nav-planner", "#planner-tab-run", "#planner-tab-gear", "#nav-codex")


def test_persian_is_default_and_rtl(app):
    a = app(lang="fa")
    assert a.js("[document.documentElement.lang, document.documentElement.dir]") == ["fa", "rtl"]
    assert a.page.locator("#nav-planner").inner_text().strip() == "بیلد پلنر"
    assert a.page.get_attribute("#search-input", "placeholder") == "جستجوی ترکیب‌ها"
    a.click("#nav-planner")
    a.click("#nav-codex")
    assert a.errors == []
    assert a.external == [], "the app must not request anything outside its own folder"


@pytest.mark.parametrize("width", [360, 1280])
@pytest.mark.parametrize("build", [DEM_BUILD, GOC_BUILD])
def test_persian_no_horizontal_scroll(app, width, build):
    a = app(build, width=width, lang="fa")
    for tab in TABS:
        a.click(tab)
        assert a.js("document.documentElement.scrollWidth") <= width, tab


def test_game_names_and_card_text_stay_english(app):
    a = app(lang="fa")
    titles = a.page.locator(".combo-card .card-title").all_inner_texts()
    assert "Supernova" in titles and "Deus Ex Machina" in titles
    a.js("() => document.querySelector(\".combo-card[data-id='supernova']\").click()")
    a.page.wait_for_timeout(400)
    body = a.page.locator("#modal-content").inner_text()
    assert "Increase Spirit Damage by 24X" in body, "card text must stay as in the game"
    # a synergy effect that starts with "Remove" is game text, not the slot's remove button
    a.click(".modal-close-btn")
    a.click("#nav-codex")
    page_text = a.js("document.body.innerText")
    assert "حذف Debuff" not in page_text
    assert "Remove Debuff of" in page_text


def test_planner_persian_labels(app):
    a = app(DEM_BUILD, lang="fa")
    a.click("#nav-planner")
    text = a.page.locator("#tab-planner").inner_text()
    for word in ("بیلد تو", "Overmind فعاله", "بیلدهای ذخیره‌شده", "کپی لینک بیلد"):
        assert word in text, word
    a.click("#planner-tab-run")
    assert "چک‌لیست اولتیمیت" in a.page.locator("#tab-planner").inner_text()


def test_toast_is_translated(app):
    a = app(lang="fa")
    a.js("() => document.querySelector(\".combo-card[data-id='supernova'] .btn-pin\").click()")
    a.page.wait_for_timeout(300)
    assert a.last_toast().strip() == "Supernova توی اسلات 1 پین شد."


def test_language_switch_round_trip(app):
    a = app(lang="fa")
    a.click("#btn-lang")
    a.page.wait_for_selector(".combo-card")
    assert a.js("[document.documentElement.lang, document.documentElement.dir]") == ["en", "ltr"]
    assert a.page.locator("#nav-planner").inner_text().strip() == "Build Planner"
    assert a.page.locator("#btn-lang").inner_text().strip() == "فا"
    a.click("#btn-lang")
    a.page.wait_for_selector(".combo-card")
    assert a.js("document.documentElement.dir") == "rtl"


def test_card_keywords_stay_english(app):
    """Highlighted words inside card text (Size, Cooldown, Damage) are game text, not UI labels."""
    a = app(lang="fa")
    a.js("() => document.querySelector(\".combo-card[data-id='overmind']\").click()")
    a.page.wait_for_timeout(400)
    words = a.page.locator("#modal-content .mech-hl").all_inner_texts()
    assert "Size" in words and "Cooldown" in words
    assert not any(w in ("اندازه", "کول‌داون", "دمیج") for w in words)