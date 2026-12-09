#pragma once

// Only with PLUGIN_LICENSING=moonbase
#if JUCE_MODULE_AVAILABLE_moonbase_licensing

#include <moonbase_licensing/moonbase_licensing.h>
#include <webview_editor/webview_editor.h>

//==============================================================================
/** The plugin's Moonbase licence: silence without one, and Moonbase's panel in place of the page. */
class MoonbaseLicence final : private juce::ChangeListener
{
public:
    MoonbaseLicence();

    void prepare (double sampleRate);

    // After the plugin's own processing
    void process (juce::AudioBuffer<float>&);

    // The panel, and the function behind the page's "Licence" menu item
    void addTo (WebViewEditor::Plugin&);

    // For tests, before the processor is made: Moonbase is never asked and no licence file is read
    static void stayOffline (bool licensed);

private:
    void changeListenerCallback (juce::ChangeBroadcaster*) override;
    bool open() const;

    moonbase::juce_integration::ActivationController controller;
    moonbase::juce_integration::LicenseGate gate;
    // While Moonbase first reads the stored licence, when a licensed plugin would otherwise start silent
    std::atomic<bool> checking { false };
    // Beside the licence, once a trial has run on this computer
    const juce::File trialStarted;
    juce::Component::SafePointer<moonbase::juce_integration::ActivationComponent> panel;

    JUCE_DECLARE_NON_COPYABLE_WITH_LEAK_DETECTOR (MoonbaseLicence)
};

#endif
