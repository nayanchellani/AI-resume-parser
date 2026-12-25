const test = require('node:test');
const assert = require('node:assert/strict');
const workflow = require('./resume-parser-workflow.json');
const sample = require('./samples/profile.json');
const nodes = new Map(workflow.nodes.map(node => [node.name, node]));

test('template is inactive and free of saved credential bindings', () => {
  assert.equal(workflow.active, false);
  assert.deepEqual(workflow.pinData, {});
  for (const node of nodes.values()) {
    assert.equal(node.credentials, undefined, node.name);
  }
  assert.match(nodes.get('Search files and folders').parameters.queryString, /^'INPUT_FOLDER_ID' in parents/);
  assert.match(nodes.get('Search files and folders1').parameters.queryString, /^'OUTPUT_FOLDER_ID' in parents/);
  assert.equal(nodes.get('Upload file').parameters.folderId.value, 'OUTPUT_FOLDER_ID');
});

test('every node belongs to the manual flow and all links resolve', () => {
  assert.equal(nodes.size, workflow.nodes.length);
  const links = new Map([...nodes.keys()].map(name => [name, []]));
  for (const [from, types] of Object.entries(workflow.connections)) {
    assert.ok(nodes.has(from), from);
    for (const edge of Object.values(types).flat(2)) {
      assert.ok(nodes.has(edge.node), edge.node);
      // A model supplies the chain rather than receiving an execution item.
      if (edge.type === 'ai_languageModel') links.get(edge.node).push(from);
      else links.get(from).push(edge.node);
    }
  }
  const seen = new Set([workflow.nodes.find(n => n.type.endsWith('.manualTrigger')).name]);
  for (const name of seen) for (const next of links.get(name)) seen.add(next);
  assert.deepEqual(seen, new Set(nodes.keys()));
  assert.deepEqual(links.get('Switch'), ['Extract from File1', 'Convert a file', 'Analyze an image']);
  assert.deepEqual(links.get('Upload file'), ['Loop Over Items']);
});

// Run the repository's own reviewed Code nodes with synthetic n8n inputs.
function run(number, items, lookup) {
  const code = nodes.get('Code in JavaScript' + number).parameters.jsCode;
  const execute = new Function('items', '$input', '$items', '$execution', '$runIndex', code);
  return execute(items, { all: () => items }, lookup, { id: 'demo' }, 0);
}

test('an existing JSON report skips its PDF regardless of case', () => {
  const remaining = run(2, [], name => name === 'Search files and folders'
    ? [{ json: { name: 'Alex.PDF' } }, { json: { name: 'New.docx' } }]
    : [{ json: { name: 'alex.json' } }]);
  assert.deepEqual(remaining, [{ json: { name: 'New.docx' } }]);
});

for (const number of [3, 4]) {
  test('normalization and JSON upload for branch ' + number, () => {
    const lookup = () => [{ json: { id: 'demo', name: 'alex.pdf', mimeType: 'application/pdf' } }];
    const text = JSON.stringify(sample);
    const json = number === 3 ? { content: { parts: [{ text }] } } : { text };
    const [result] = run(number, [{ json }], lookup);
    assert.equal(result.json.success, true);
    assert.equal(result.json.data.full_name, sample.full_name);
    assert.equal(result.json.data.total_experience_months, 12);
    assert.equal(result.json.data.owner, null);
    const [upload] = run(1, [result], lookup);
    assert.equal(upload.binary.data.fileName, 'alex.json');
    assert.deepEqual(JSON.parse(Buffer.from(upload.binary.data.data, 'base64')), result.json);
  });

  test('bad output does not leak raw text for branch ' + number, () => {
    for (const text of ['private malformed text', '[]']) {
      const [result] = run(number, [{ json: { text } }]);
      assert.equal(result.json.success, false);
      assert.ok(!JSON.stringify(result).includes('private malformed text'));
    }
  });
}
