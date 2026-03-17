# YAML to TSV

A VSCode extension that converts configuration YAML (e.g. `application.yaml`) into a three-column TSV: `key/value/comment`.

## Usage

1. Open a YAML file (or right-click it in the Explorer).
2. Run `YAML: Convert to TSV` from the Command Palette.
3. A `.tsv` file will be generated in the same folder.

## Spec (Draft)

- TSV header: `key\tvalue\tcomment`
- key: dot-joined path from the root
- value: scalars are stringified, empty is blank
- comment: leading comments (consecutive lines) + inline comment, joined with ` / `
- tabs/newlines inside fields are escaped as `\\t`, `\\n`

## Notes

- YAML sequences use index-based keys (e.g. `servers.0.host`).
- The conversion logic is a draft. Let me know your preferred behavior.
