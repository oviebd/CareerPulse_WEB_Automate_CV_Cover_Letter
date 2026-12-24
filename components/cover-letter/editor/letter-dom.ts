/** Reading and typing in the letter inside the preview page. */

const isBreak = (node: Node) => node.nodeName === 'BR';

function textOf(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) return (node as Text).data;
  if (isBreak(node)) return '\n';
  return Array.from(node.childNodes, textOf).join('');
}

const isParagraph = (node: Node) => node.nodeName === 'P' || node.nodeName === 'DIV';

/** The letter as plain text: a blank line between paragraphs, as it is saved. */
export function readLetter(box: HTMLElement): string {
  const parts: string[] = [];
  let loose = '';
  const endLoose = () => {
    if (loose.trim()) parts.push(loose);
    loose = '';
  };
  for (const node of Array.from(box.childNodes)) {
    if (isParagraph(node)) {
      endLoose();
      parts.push(textOf(node));
    } else {
      loose += textOf(node);
    }
  }
  endLoose();
  return parts
    .map((p) => p.replace(/\u00a0/g, ' ').trim())
    .filter(Boolean)
    .join('\n\n');
}

/** How many characters are before the caret, or null when it isn't in the letter. */
export function caretOffset(box: HTMLElement): number | null {
  const selection = box.ownerDocument.getSelection();
  if (!selection?.rangeCount) return null;
  const { startContainer, startOffset } = selection.getRangeAt(0);
  if (!box.contains(startContainer)) return null;
  const before = box.ownerDocument.createRange();
  before.selectNodeContents(box);
  before.setEnd(startContainer, startOffset);
  return before.toString().length;
}

/** Puts the caret back, on whichever page now shows that place. */
export function placeCaret(boxes: HTMLElement[], offset: number): void {
  for (const [index, box] of boxes.entries()) {
    const doc = box.ownerDocument;
    const walker = doc.createTreeWalker(box, NodeFilter.SHOW_TEXT);
    let left = offset;
    let spot: Text | null = null;
    while (walker.nextNode()) {
      spot = walker.currentNode as Text;
      if (left <= spot.length) break;
      left -= spot.length;
    }
    const range = doc.createRange();
    if (spot) range.setStart(spot, Math.min(left, spot.length));
    else range.selectNodeContents(box);
    range.collapse(true);
    const page = box.closest('.doc-page')?.getBoundingClientRect();
    const at = range.getClientRects()[0];
    const here = !page || !at || (at.left >= page.left - 1 && at.left <= page.right + 1);
    if (!here && index < boxes.length - 1) continue;
    box.focus({ preventScroll: true });
    const selection = doc.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
    return;
  }
}

const STYLE = `
.letter[contenteditable] { display: block !important; min-height: 1.5em; border-radius: 3px; outline: 0; cursor: text; caret-color: #2563eb; transition: box-shadow .2s; }
.letter[contenteditable]:hover { box-shadow: 0 0 0 9px rgba(37, 99, 235, .06); }
.letter[contenteditable]:focus { box-shadow: 0 0 0 9px #fff, 0 0 0 11px #8fb2fa; }
.letter[data-empty]::before { content: 'Click here and start writing.'; float: left; height: 0; color: #5e6470; pointer-events: none; }
.letter p:empty { min-height: 1.5em; }
@media (prefers-reduced-motion: reduce) { .letter { transition: none !important; } }`;

export interface LetterTyping {
  onText: (text: string) => void;
  onUndo: () => void;
  onRedo: () => void;
}

/** Makes the letter on the page something to type in. Returns the letter, once per page. */
export function makeEditable(doc: Document, typing: () => LetterTyping): HTMLElement[] {
  const style = doc.createElement('style');
  style.textContent = STYLE;
  doc.head.appendChild(style);
  const boxes = Array.from(doc.querySelectorAll<HTMLElement>('.letter'));
  const showEmpty = (box: HTMLElement, text: string) => box.toggleAttribute('data-empty', !text);

  for (const box of boxes) {
    if (!box.querySelector('p')) box.innerHTML = '<p><br></p>';
    showEmpty(box, readLetter(box));
    box.contentEditable = 'true';
    box.spellcheck = true;
    box.setAttribute('role', 'textbox');
    box.setAttribute('aria-multiline', 'true');
    box.setAttribute('aria-label', 'Letter text');

    box.addEventListener('focus', () => void doc.execCommand('defaultParagraphSeparator', false, 'p'));
    box.addEventListener('beforeinput', (e) => {
      if (e.inputType === 'historyUndo' || e.inputType === 'historyRedo') {
        e.preventDefault();
        if (e.inputType === 'historyUndo') typing().onUndo();
        else typing().onRedo();
      } else if (e.inputType.startsWith('format')) {
        e.preventDefault(); // a letter is saved as plain text
      }
    });
    box.addEventListener('keydown', (e) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
      const key = e.key.toLowerCase();
      if (key !== 'z' && key !== 'y') return;
      e.preventDefault();
      if (key === 'y' || e.shiftKey) typing().onRedo();
      else typing().onUndo();
    });
    box.addEventListener('paste', (e) => {
      e.preventDefault();
      const text = (e.clipboardData?.getData('text/plain') ?? '').replace(/\r\n?/g, '\n').trim();
      text.split(/\n\s*\n/).forEach((paragraph, i) => {
        if (i > 0) doc.execCommand('insertParagraph');
        paragraph.split('\n').forEach((line, j) => {
          if (j > 0) doc.execCommand('insertLineBreak');
          if (line) doc.execCommand('insertText', false, line);
        });
      });
    });
    box.addEventListener('drop', (e) => e.preventDefault());
    box.addEventListener('input', () => {
      if (!box.querySelector('p') && !box.textContent) box.innerHTML = '<p><br></p>';
      const text = readLetter(box);
      showEmpty(box, text);
      typing().onText(text);
    });
  }
  return boxes;
}
