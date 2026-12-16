#include "ModulateWebView.h"
#include "../Parameters.h"
#include <webview_editor/webview_editor.h>

namespace
{
    // As EDITOR_WIDTH and EDITOR_HEIGHT in ui/src/layout.ts
    constexpr int editorWidth = 1040, editorHeight = 660;

    // As --color-background in ui/src/styles.css
    const juce::Colour editorBackground { 0xff060707 };

    // { "filter_cutoff": { source: "lfo", index, min, max }, ... }, for the assigned parameters
    juce::var toVar (const ModulateSynth::Assignments& assignments)
    {
        auto byId = std::make_unique<juce::DynamicObject>();

        for (size_t i = 0; i < assignments.size(); ++i)
        {
            const auto& assignment = assignments[i];

            if (! assignment.isAssigned())
                continue;

            auto entry = std::make_unique<juce::DynamicObject>();
            entry->setProperty ("source", assignment.isLFO() ? "lfo" : "env");
            entry->setProperty ("index", assignment.sourceIndex);
            entry->setProperty ("min", assignment.minValue);
            entry->setProperty ("max", assignment.maxValue);
            byId->setProperty (ParameterSpecs::all[i]->id, juce::var (entry.release()));
        }

        return juce::var (byId.release());
    }

    // Each LFO's points as { x, y }, none for the default shape
    juce::var toVar (const ModulateSynth::Curves& curves)
    {
        juce::Array<juce::var> lfos;

        for (const auto& curve : curves)
        {
            juce::Array<juce::var> points;

            for (const auto& point : curve.view())
            {
                auto entry = std::make_unique<juce::DynamicObject>();
                entry->setProperty ("x", point.x);
                entry->setProperty ("y", point.y);
                points.add (juce::var (entry.release()));
            }

            lfos.add (points);
        }

        return lfos;
    }

    juce::var toVar (const ModulateSynth::Live::Values& live)
    {
        juce::Array<juce::var> values;

        for (const auto value : live)
            values.add (value);

        return values;
    }

    // What the page has, so it hears only about changes, and not its own
    struct SentState
    {
        ModulateSynth::Assignments modulation;
        ModulateSynth::Curves curves;
        ModulateSynth::Live::Values live;
        bool sendAll = false;
    };
}

juce::AudioProcessorEditor* createWebViewEditor (AudioPluginAudioProcessor& processor)
{
    auto sent = std::make_shared<SentState> (processor.getModulationManager().getAssignments(), processor.getLFOCurves(),
                                             processor.getLive().values());

    const auto withOptions = [&processor, sent] (juce::WebBrowserComponent::Options options)
    {
        auto& modulation = processor.getModulationManager();

        return options
            .withInitialisationData ("modulation", toVar (sent->modulation))
            .withInitialisationData ("curves", toVar (sent->curves))
            .withInitialisationData ("live", toVar (sent->live))
            // The page is listening now
            .withNativeFunction ("sendAll", [sent] (const auto&, auto complete)
            {
                sent->sendAll = true;
                complete ({});
            })
            // Source 1 is an LFO, 2 an envelope, and 0 clears it
            .withNativeFunction ("setModulation", [sent, &modulation] (const auto& args, auto complete)
            {
                const auto id = args[0].toString();
                modulation.setAssignment (id, { Modulation::sourceFromNumber (args[1]), args[2], args[3], args[4] });

                // The page has this edit already
                if (const auto index = Parameters::indexOf (id))
                    sent->modulation[*index] = modulation.getAssignment (id);

                complete ({});
            })
            // The points as x, y pairs
            .withNativeFunction ("setCurve", [sent, &processor] (const auto& args, auto complete)
            {
                const int lfo = args[0];
                std::vector<LfoCurve::Point> points;

                if (const auto* values = args[1].getArray())
                    for (int i = 0; i + 1 < values->size(); i += 2)
                        points.emplace_back (values->getUnchecked (i), values->getUnchecked (i + 1));

                if (juce::isPositiveAndBelow (lfo, ModulateSynth::numLfos))
                {
                    const auto index = static_cast<size_t> (lfo);
                    processor.setLFOCurvePoints (index, points);
                    sent->curves[index] = processor.getLFOCurves()[index];
                }

                complete ({});
            });
    };

    // Whatever changed them: the page, a preset, or the host restoring a session
    const auto onTick = [&processor, sent] (const WebViewEditor::EmitEvent& emit)
    {
        const auto sendAll = std::exchange (sent->sendAll, false);

        if (const auto live = processor.getLive().values(); sendAll || live != sent->live)
        {
            sent->live = live;
            emit ("live", toVar (live));
        }

        if (const auto modulation = processor.getModulationManager().getAssignments(); sendAll || modulation != sent->modulation)
        {
            sent->modulation = modulation;
            emit ("modulation", toVar (modulation));
        }

        if (const auto curves = processor.getLFOCurves(); sendAll || curves != sent->curves)
        {
            sent->curves = curves;
            emit ("curves", toVar (curves));
        }
    };

    WebViewEditor::Plugin plugin { .specs = ParameterSpecs::all,
                                   .parameters = processor.getAPVTS(),
                                   .presets = &processor.getPresetManager(),
                                   .meter = &processor.getOutputMeter(),
                                   .updates = &processor.getUpdateCheck(),
                                   .width = editorWidth,
                                   .height = editorHeight,
                                   .background = editorBackground,
                                   .onTick = onTick,
                                   .withOptions = withOptions };

   #if JUCE_MODULE_AVAILABLE_moonbase
    processor.getLicence().addTo (plugin);
   #endif

    return new WebViewEditor (processor, plugin);
}
