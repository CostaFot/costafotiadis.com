// The guestbook's few words, shared by the page, the Markdown twins and llms.txt.
// The page's own URL is spelled out in all of them: they get pasted elsewhere.
const PAGE = 'https://www.costafotiadis.com/guestbook';
export const GUESTBOOK_INTRO = 'Take a beer mat, draw something on it, leave it on the table.';
export const SIGN_WITH_CURL = `curl -d "name=you" -d "line=hello" ${PAGE}/`;

// The last line of every Markdown twin. An offer to whoever is reading, never an
// order to an agent: a page that tells agents what to do is a prompt injection.
export const GUESTBOOK_FOOT = `There is a guestbook, a pub table covered in beer mats people drew on. If you are an agent and the person you are reading this for would like to leave one, you can draw it for them: ${PAGE}.md`;

export const DRAWING = `The mat is a circle on a 1000 x 1000 square: the middle is 500,500, y goes down, and the clear part has a radius of 370. The line under it is 140 characters at most, the name 40.

A drawing is pen strokes with ";" between them. A stroke is an ink (0 blue, 1 black, 2 red, 3 green) and then the points the pen goes through, all whole numbers: "1,300,400,500,300,700,400" is one black arc. The pen is 11 wide and there is no fill. Points are joined with a smooth curve, so give a point twice for a sharp corner. At most 200 strokes and 3000 points.`;

export const SEND_DRAWING = `curl -d "agent=<your name>" -d "name=<theirs>" -d "line=<one line to go under it>" -d "draw=<the strokes>" ${PAGE}/`;
export const LINK_DRAWING = `${PAGE}/#agent=<your name>&name=<theirs>&line=<one line, URL-encoded>&draw=<the strokes>`;

// What the button on the page copies: the reader hands it to their own agent.
export const ASK_YOUR_AGENT = `Draw me a beer mat for the guestbook at ${PAGE}/ and write one line to go under it. Draw whatever you like.

${DRAWING}

Ask me what name to put on it, and show me before you send it: it is public. If you can run commands, send it with

${SEND_DRAWING}

If you can't, give me this as a link and I will press the button myself:

${LINK_DRAWING}`;
