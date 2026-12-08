// Neither compiler sees across the bridge, so this checks both sides use the same names.
// Only Modulate's own: the shared ones are SampleRealm-Modules'
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { EDITOR_HEIGHT, EDITOR_WIDTH } from '../../src/layout.ts';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

// With the licence's, which only a plugin licensed by Moonbase has
const cpp = read('../../../Source/webview/ModulateWebView.cpp') + read('../../../Source/MoonbaseLicence.cpp');
const page = read('../../src/plugin/pluginBackend.ts') + read('../../src/plugin/index.tsx');

const styles = read('../../src/styles.css');

const names = (source: string, pattern: RegExp) => [...new Set([...source.matchAll(pattern)].map((match) => match[1]))].sort();

test('the page calls each native function the editor defines, and no others', () => {
  const defined = names(cpp, /withNativeFunction \("(\w+)"/g);
  assert.ok(defined.length > 0);
  assert.deepEqual(names(page, /getNativeFunction\('(\w+)'\)/g), defined);
});

test('the page listens for each event the editor sends, and no others', () => {
  const sent = names(cpp, /emit \("(\w+)"/g);
  assert.ok(sent.length > 0);
  assert.deepEqual(names(page, /onEvent<.+?>\('(\w+)'/g), sent);
});

test('the page reads each piece of initialisation data the editor gives it, and no others', () => {
  const given = names(cpp, /withInitialisationData \("(\w+)"/g);
  assert.ok(given.length > 0);
  assert.deepEqual(names(page, /initialData<.+?>\('(\w+)'\)/g), given);
});

test("the editor's window has the page's size and background", () => {
  assert.deepEqual(cpp.match(/editorWidth = (\d+), editorHeight = (\d+)/)?.slice(1).map(Number), [EDITOR_WIDTH, EDITOR_HEIGHT]);

  const background = styles.match(/--color-background: #(\w{6});/)?.[1];
  assert.ok(background);
  assert.equal(cpp.match(/editorBackground \{ 0xff(\w{6}) \}/)?.[1], background);
});
