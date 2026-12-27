import { figure } from "../../kit/index.mjs";

export default figure({
  id: "q-binary-tree",
  use: "question",
  recipe: "tree",
  subject: "Computer Science 9618, abstract data types",
  point: "Say where the value 31 goes in this binary tree.",
  title: "An ordered binary tree",
  desc: "The root is 27. Its left child is 14 and its right child is 35. Under 14 are 9 and 19. Under 35 are 30 on the left and 42 on the right.",
  focus: "the value to place",
  answer: ["right of 30", "right child of 30"],
  numbers: { "27 14 35 9 19 30 42": "given: the tree", "31": "given: the value to add" },
  size: [640, 380],
  draw: ({ node, stroke, text }) => {
    const at = { 27: [260, 62], 14: [140, 178], 35: [380, 178], 9: [76, 300], 19: [204, 300], 30: [316, 300], 42: [444, 300] }, links = [[27, 14], [27, 35], [14, 9], [14, 19], [35, 30], [35, 42]];
    return [links.map(([a, b]) => stroke([at[a], at[b]], { w: 1.8 })), Object.entries(at).map(([n, p]) => node(...p, n, { r: 32, c: "page" })), node(552, 62, "31", { r: 32, c: "cyanTint" }), text(552, 126, "to add", { at: "middle", c: "cyanText", bold: true })];
  },
});
