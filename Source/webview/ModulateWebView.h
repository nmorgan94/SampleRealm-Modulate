#pragma once

#include "../PluginProcessor.h"

//==============================================================================
/** The editor: the shared WebView one, with Modulate's modulation, LFO curves and live state. The page side is ui/src/plugin/pluginBackend.ts. */
juce::AudioProcessorEditor* createWebViewEditor (AudioPluginAudioProcessor&);
