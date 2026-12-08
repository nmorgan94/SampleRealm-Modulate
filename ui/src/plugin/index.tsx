import { createRoot } from 'react-dom/client';
import { getNativeFunction } from '@juce-framework/webview';
import { modulateBackend } from './pluginBackend.ts';
import { ModulateEditor } from '../ModulateEditor.tsx';
import './styles.css';

const root = createRoot(document.getElementById('root')!);

// As licenceShow in Source/MoonbaseLicence.cpp, which only a plugin licensed by Moonbase has
const showLicence = () => void getNativeFunction('licenceShow')();

try {
  const licensedByMoonbase = window.__JUCE__.initialisationData.__juce__functions.includes('licenceShow');
  root.render(<ModulateEditor backend={modulateBackend()} showLicence={licensedByMoonbase ? showLicence : undefined} />);
} catch (error) {
  console.error(error);
  root.render(<pre className="p-5 text-fg">{`The editor couldn't connect to the plugin.\n${error}`}</pre>);
}
