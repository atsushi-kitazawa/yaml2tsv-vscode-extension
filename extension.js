const vscode = require("vscode");
const YAML = require("yaml");

function normalizeCommentText(commentText) {
  if (!commentText) return [];
  return commentText
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*#?\s?/, "").trim())
    .filter((line) => line.length > 0);
}

function collectComments(node, keyNode) {
  const before = normalizeCommentText(
    (node && node.commentBefore) || (keyNode && keyNode.commentBefore) || ""
  );
  const inline = normalizeCommentText(
    (node && node.comment) || (keyNode && keyNode.comment) || ""
  );
  return [...before, ...inline].join(" / ");
}

function escapeTsv(text) {
  return String(text)
    .replace(/\t/g, "\\t")
    .replace(/\r/g, "\\r")
    .replace(/\n/g, "\\n");
}

function nodeToString(node) {
  if (!node) return "";
  if (YAML.isScalar(node)) {
    if (node.value === null || node.value === undefined) return "";
    return String(node.value);
  }
  if (YAML.isMap(node) || YAML.isSeq(node)) {
    if (node.items && node.items.length === 0) return "";
    if (typeof node.toJSON === "function") {
      return JSON.stringify(node.toJSON());
    }
    return JSON.stringify(node);
  }
  return String(node);
}

function flattenNode(node, path, rows) {
  if (YAML.isMap(node)) {
    if (!node.items || node.items.length === 0) {
      rows.push({ key: path, value: "", comment: "" });
      return;
    }
    for (const item of node.items) {
      const keyNode = item.key;
      const valueNode = item.value;
      const key = String(keyNode && keyNode.value !== undefined ? keyNode.value : "");
      const nextPath = path ? `${path}.${key}` : key;
      if (YAML.isMap(valueNode) || YAML.isSeq(valueNode)) {
        flattenNode(valueNode, nextPath, rows);
      } else {
        rows.push({
          key: nextPath,
          value: nodeToString(valueNode),
          comment: collectComments(valueNode, keyNode),
        });
      }
    }
    return;
  }

  if (YAML.isSeq(node)) {
    if (!node.items || node.items.length === 0) {
      rows.push({ key: path, value: "", comment: "" });
      return;
    }
    node.items.forEach((item, index) => {
      const nextPath = path ? `${path}.${index}` : String(index);
      if (YAML.isMap(item) || YAML.isSeq(item)) {
        flattenNode(item, nextPath, rows);
      } else {
        rows.push({
          key: nextPath,
          value: nodeToString(item),
          comment: collectComments(item, null),
        });
      }
    });
    return;
  }

  rows.push({ key: path, value: nodeToString(node), comment: collectComments(node, null) });
}

function buildTsv(rows) {
  const lines = ["key\tvalue\tcomment"];
  for (const row of rows) {
    const key = escapeTsv(row.key || "");
    const value = escapeTsv(row.value || "");
    const comment = escapeTsv(row.comment || "");
    lines.push(`${key}\t${value}\t${comment}`);
  }
  return lines.join("\n");
}

async function convertYamlToTsv(uri) {
  const bytes = await vscode.workspace.fs.readFile(uri);
  const text = Buffer.from(bytes).toString("utf8");
  if (!text.trim()) {
    throw new Error("Empty file.");
  }

  const doc = YAML.parseDocument(text, {
    keepCstNodes: true,
    keepNodeTypes: true,
  });

  if (doc.errors && doc.errors.length > 0) {
    throw new Error(doc.errors[0].message);
  }

  const rows = [];
  if (doc.contents) {
    flattenNode(doc.contents, "", rows);
  }

  const tsv = buildTsv(rows);
  const outUri = uri.with({ path: uri.path.replace(/\.(ya?ml)$/i, "") + ".tsv" });
  await vscode.workspace.fs.writeFile(outUri, Buffer.from(tsv, "utf8"));

  return outUri;
}

function getTargetUri() {
  const editor = vscode.window.activeTextEditor;
  if (editor && editor.document && editor.document.uri) {
    return editor.document.uri;
  }
  return null;
}

function activate(context) {
  const disposable = vscode.commands.registerCommand("yaml2tsv.convert", async (uri) => {
    try {
      const targetUri = uri || getTargetUri();
      if (!targetUri) {
        vscode.window.showErrorMessage("No YAML file selected.");
        return;
      }

      const outUri = await convertYamlToTsv(targetUri);
      vscode.window.showInformationMessage(`TSV generated: ${outUri.fsPath}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      vscode.window.showErrorMessage(`YAML to TSV failed: ${message}`);
    }
  });

  context.subscriptions.push(disposable);
}

function deactivate() {}

module.exports = {
  activate,
  deactivate,
};
