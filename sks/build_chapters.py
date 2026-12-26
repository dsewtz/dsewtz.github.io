#!/usr/bin/env python3
"""Convert ELWIS chapter .htm/.html files into one combined JSON file."""

import argparse
import html
import json
import re
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import quote, unquote

DEFAULT_CHAPTER_FILES = [
    Path("Navigation.htm"),
    Path("Schifffahrtsrecht.htm"),
    Path("SeemannschaftI.htm"),
    Path("SeemannschaftII.htm"),
    Path("Wetterkunde.htm"),
]

NUMBER_RE = re.compile(r"^Nummer\s+(\d+)\s*:?$", re.IGNORECASE)
VOID_TAGS = {
    "area", "base", "br", "col", "embed", "hr", "img",
    "input", "link", "meta", "param", "source", "track", "wbr",
}
MEDIA_TAGS = {"svg", "table", "ul", "ol"}


class Node:
    def __init__(self, tag: str, attrs: list[tuple[str, str | None]]):
        self.tag = tag.lower()
        self.attrs: dict[str, str] = {k.lower(): (v or "") for k, v in attrs}
        self.children: list[Node | str] = []
        self.parent: Node | None = None

    def get_classes(self) -> set[str]:
        return set(self.attrs.get("class", "").split())

    def matches_p_line(self) -> bool:
        return self.tag == "p" and "line" in self.get_classes()

    def iter_elements(self):
        for child in self.children:
            if isinstance(child, Node):
                yield child
                yield from child.iter_elements()

    def find_first(self, tag: str) -> Node | None:
        tag = tag.lower()
        for el in self.iter_elements():
            if el.tag == tag:
                return el
        return None

    def has_any(self, tags: set[str]) -> bool:
        return any(el.tag in tags for el in self.iter_elements())

    def text_content(self) -> str:
        return "".join(
            child if isinstance(child, str) else child.text_content()
            for child in self.children
        )

    def inner_html(self) -> str:
        return "".join(
            html.escape(c, quote=False) if isinstance(c, str) else c.outer_html()
            for c in self.children
        )

    def outer_html(self) -> str:
        attr_str = "".join(
            f' {k}="{html.escape(v, quote=True)}"' for k, v in self.attrs.items()
        )
        if self.tag in VOID_TAGS:
            return f"<{self.tag}{attr_str}>"
        return f"<{self.tag}{attr_str}>{self.inner_html()}</{self.tag}>"


class MiniDOMParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.root = Node("document", [])
        self.stack: list[Node] = [self.root]

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]):
        node = Node(tag, attrs)
        node.parent = self.stack[-1]
        self.stack[-1].children.append(node)
        if node.tag not in VOID_TAGS:
            self.stack.append(node)

    def handle_startendtag(self, tag: str, attrs: list[tuple[str, str | None]]):
        node = Node(tag, attrs)
        node.parent = self.stack[-1]
        self.stack[-1].children.append(node)

    def handle_endtag(self, tag: str):
        tag = tag.lower()
        for idx in range(len(self.stack) - 1, 0, -1):
            if self.stack[idx].tag == tag:
                del self.stack[idx:]
                break

    def handle_data(self, data: str):
        self.stack[-1].children.append(data)


def normalize_img_src(src: str) -> str:
    """Point all relative image references into the flat 'img/' folder."""
    raw = src.strip()
    if not raw or raw.startswith(("data:", "http://", "https://")):
        return raw

    decoded = unquote(raw).replace("\\", "/")
    filename = decoded.rsplit("/", 1)[-1]
    return f"img/{quote(filename)}"


def read_html_file(path: Path) -> str:
    for encoding in ("utf-8-sig", "utf-8", "cp1252", "latin-1"):
        try:
            return path.read_text(encoding=encoding)
        except UnicodeDecodeError:
            continue
    return path.read_text(encoding="utf-8", errors="replace")


def parse_elwis_html(raw_html: str) -> list[dict[str, str]]:
    parser = MiniDOMParser()
    parser.feed(raw_html)
    parser.close()

    body = parser.root.find_first("body") or parser.root

    for el in body.iter_elements():
        if el.tag == "img" and el.attrs.get("src"):
            el.attrs["src"] = normalize_img_src(el.attrs["src"])

    first_marker = next(
        (el for el in body.iter_elements() if el.matches_p_line()),
        None,
    ) or body.find_first("p")

    container = first_marker.parent if (first_marker and first_marker.parent) else body
    nodes = [child for child in container.children if isinstance(child, Node)]

    cards: list[dict[str, str]] = []
    current: dict | None = None

    def flush():
        nonlocal current
        if current and current["question"]:
            cards.append(
                {
                    "number": current["number"],
                    "question": current["question"],
                    "answer": "".join(current["ans"]),
                }
            )
        current = None

    for el in nodes:
        if el.matches_p_line():
            flush()
            continue

        if el.tag == "p":
            num_match = NUMBER_RE.match(el.text_content().strip())
            if num_match:
                flush()
                current = {"number": num_match.group(1), "question": "", "ans": []}
                continue

        if not current:
            continue

        has_img = el.tag == "img" or (el.find_first("img") is not None)
        text = el.text_content().strip()

        if not current["question"]:
            if not text and not has_img:
                continue
            strong_el = el.find_first("strong")
            current["question"] = (strong_el or el).inner_html().strip()
        elif not current["ans"] and has_img and not text:
            current["question"] += el.outer_html()
        elif text or has_img or el.has_any(MEDIA_TAGS):
            current["ans"].append(el.outer_html())

    flush()
    return cards


def chapter_title_from_stem(stem: str) -> str:
    cleaned = re.sub(r"^ELWIS\s*-\s*", "", stem, flags=re.IGNORECASE).strip() or stem
    # Restore space before trailing Roman numerals (e.g., SeemannschaftI -> Seemannschaft I)
    return re.sub(r"([a-zäöüß])(I{1,3}|IV|V)$", r"\1 \2", cleaned)


def main():
    arg_parser = argparse.ArgumentParser(
        description="Convert ELWIS HTML chapter files into one combined JSON file."
    )
    arg_parser.add_argument(
        "files",
        nargs="*",
        type=Path,
        default=DEFAULT_CHAPTER_FILES,
        help="Input .htm/.html chapter files (defaults to the 5 chapter files)",
    )
    arg_parser.add_argument(
        "-o",
        "--output",
        type=Path,
        default=Path("chapters.json"),
        help="Output JSON file path (default: chapters.json)",
    )
    arg_parser.add_argument(
        "--js",
        type=Path,
        default=Path("chapters.js"),
        help="Output JS file exposing window.CHAPTERS_DATA (default: chapters.js)",
    )
    args = arg_parser.parse_args()

    input_files = args.files or DEFAULT_CHAPTER_FILES
    chapters: dict[str, dict] = {}

    for file_path in input_files:
        raw_html = read_html_file(file_path)
        cards = parse_elwis_html(raw_html)
        key = file_path.name
        chapters[key] = {
            "title": chapter_title_from_stem(file_path.stem),
            "file": file_path.name,
            "cards": cards,
        }
        print(f"Parsed {len(cards):3d} cards from {file_path.name}")

    args.output.write_text(
        json.dumps(chapters, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    json_text = json.dumps(chapters, ensure_ascii=False, indent=2) + "\n"
    args.output.write_text(json_text, encoding="utf-8")
    print(f"Wrote {len(chapters)} chapters to {args.output}")

    if args.js:
        args.js.write_text(f"window.CHAPTERS_DATA = {json_text.rstrip()};\n", encoding="utf-8")
        print(f"Wrote {len(chapters)} chapters to {args.js}")
    print(f"Wrote {len(chapters)} chapters to {args.output}")


if __name__ == "__main__":
    main()
