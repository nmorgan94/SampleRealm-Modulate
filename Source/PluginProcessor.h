#pragma once

#include <juce_audio_processors/juce_audio_processors.h>
#include <samplerealm/PeakMeter.h>
#include "dsp/ModulateSynth.h"
#include "ModulationManager.h"
#include "shared/ParameterSpecs.h"
#include "LFOCurveState.h"
#include <editor/editor.h>
#include <updates/updates.h>

// Only with PLUGIN_LICENSING=moonbase
#if JUCE_MODULE_AVAILABLE_moonbase
 #include <moonbase/moonbase.h>
#endif

//==============================================================================
class AudioPluginAudioProcessor final : public juce::AudioProcessor,
                                         private juce::ValueTree::Listener
{
public:
    //==============================================================================
    AudioPluginAudioProcessor();
    ~AudioPluginAudioProcessor() override;

    //==============================================================================
    void prepareToPlay (double sampleRate, int samplesPerBlock) override;
    void releaseResources() override;

    bool isBusesLayoutSupported (const BusesLayout& layouts) const override;

    void processBlock (juce::AudioBuffer<float>&, juce::MidiBuffer&) override;
    using AudioProcessor::processBlock;

    //==============================================================================
    juce::AudioProcessorEditor* createEditor() override;
    bool hasEditor() const override;

    //==============================================================================
    const juce::String getName() const override;

    bool acceptsMidi() const override;
    bool producesMidi() const override;
    bool isMidiEffect() const override;
    double getTailLengthSeconds() const override;

    //==============================================================================
    int getNumPrograms() override;
    int getCurrentProgram() override;
    void setCurrentProgram (int index) override;
    const juce::String getProgramName (int index) override;
    void changeProgramName (int index, const juce::String& newName) override;

    //==============================================================================
    void getStateInformation (juce::MemoryBlock& destData) override;
    void setStateInformation (const void* data, int sizeInBytes) override;

    PresetManager& getPresetManager() { return presetManager; }

    static PresetManager::Config createPresetConfig();

    // Made on first use, which reads its file: an editor's, never the host's scan
    updates::UpdateCheck& getUpdateCheck();

    //==============================================================================
    const ModulateSynth::Live& getLive() const { return synth.getLive(); }

    ModulationManager& getModulationManager() { return modulationManager; }
    
    juce::AudioProcessorValueTreeState& getAPVTS() { return apvts; }
    
    PeakMeter& getOutputMeter() { return outputMeter; }
    
    // LFO curve persistence
    std::vector<LfoCurve::Point> getLFOCurvePoints(size_t lfoIndex) const
    {
        jassert(lfoIndex < 4);
        return lfoCurveState.getCurvePoints(lfoIndex);
    }
    
    void setLFOCurvePoints(size_t lfoIndex, const std::vector<LfoCurve::Point>& points)
    {
        jassert(lfoIndex < 4);
        lfoCurveState.setCurvePoints(lfoIndex, points);
    }

    ModulateSynth::Curves getLFOCurves() const { return lfoCurveState.getCurves(); }

   #if JUCE_MODULE_AVAILABLE_moonbase
    MoonbaseLicence& getLicence() { return licence; }
   #endif

private:
    static inline const juce::Identifier modMatrixStateID { "ModMatrix" };
    static inline const juce::Identifier lfoCurvesStateID { "LFOCurves" };
    //==============================================================================
    juce::AudioProcessorValueTreeState apvts { *this, nullptr, "Parameters",
                                               createParameterLayout (ParameterSpecs::all) };
    const ParameterValues parameterValues { apvts, ParameterSpecs::all };
    ModulationManager modulationManager;
    LFOCurveState lfoCurveState;
    PresetManager presetManager { apvts, createPresetConfig() };
    ModulateSynth synth;
    PeakMeter outputMeter { 2 };

   #if JUCE_MODULE_AVAILABLE_moonbase
    MoonbaseLicence licence;
   #endif

    std::unique_ptr<updates::UpdateCheck> updateCheck;

    static juce::ValueTree getOrCreateStateChild(juce::ValueTree parent, const juce::Identifier& childID);

    // Points the modulation/LFO-curve managers at their state children. Shared by the
    // constructor and every state-restore path.
    void reinitialiseStateManagers();

    void valueTreeRedirected (juce::ValueTree&) override;

    ModulateSynth::Settings currentSettings() const;

    JUCE_DECLARE_NON_COPYABLE_WITH_LEAK_DETECTOR (AudioPluginAudioProcessor)
};
