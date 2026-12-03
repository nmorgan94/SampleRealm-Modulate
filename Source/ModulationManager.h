#pragma once

#include <juce_audio_processors/juce_audio_processors.h>

#include "Parameters.h"
#include "dsp/ModulateSynth.h"

class ModulationManager
{
public:
    using ModulationSource = Modulation::Source;
    using ModulationAssignment = Modulation::Assignment;

    ModulationManager() = default;

    // Each edit to the state, but not initialise
    std::function<void()> onEdit;

    void initialise(juce::ValueTree treeState)
    {
        state = treeState;
        rebuildSnapshot();
    }
    
    // Apply an assignment struct directly (clears the routing when unassigned).
    void setAssignment(const juce::String& parameterID, const ModulationAssignment& assignment)
    {
        if (! assignment.isAssigned())
        {
            clearAssignment(parameterID);
            return;
        }

        if (! state.isValid() || assignment == getAssignment(parameterID))
            return;

        auto assignmentNode = findAssignment(parameterID);
        if (! assignmentNode.isValid())
        {
            assignmentNode = juce::ValueTree(IDs::assignment);
            assignmentNode.setProperty(IDs::parameterID, parameterID, nullptr);
            state.addChild(assignmentNode, -1, nullptr);
        }

        assignmentNode.setProperty(IDs::sourceType, static_cast<int>(assignment.sourceType), nullptr);
        assignmentNode.setProperty(IDs::sourceIndex, assignment.sourceIndex, nullptr);
        assignmentNode.setProperty(IDs::minValue, assignment.minValue, nullptr);
        assignmentNode.setProperty(IDs::maxValue, assignment.maxValue, nullptr);
        edited();
    }

    void clearAssignment(const juce::String& parameterID)
    {
        auto assignmentNode = findAssignment(parameterID);
        if (! assignmentNode.isValid())
            return;

        state.removeChild(assignmentNode, nullptr);
        edited();
    }
    
    ModulationAssignment getAssignment(const juce::String& parameterID) const
    {
        if (const auto index = Parameters::indexOf(parameterID))
            return getAssignments()[*index];

        return {};
    }

    // Every parameter's, in ParameterSpecs::all's order. Safe from the audio thread
    ModulateSynth::Assignments getAssignments() const
    {
        const juce::SpinLock::ScopedLockType sl(snapshotLock);
        return snapshot;
    }

private:
    struct IDs
    {
        static inline const juce::Identifier assignment { "Assignment" };
        static inline const juce::Identifier parameterID { "parameterID" };
        static inline const juce::Identifier sourceType { "sourceType" };
        static inline const juce::Identifier sourceIndex { "sourceIndex" };
        static inline const juce::Identifier minValue { "minValue" };
        static inline const juce::Identifier maxValue { "maxValue" };
    };
    
    static ModulationAssignment toAssignment(const juce::ValueTree& assignmentNode)
    {
        return {
            Modulation::sourceFromNumber(assignmentNode.getProperty(IDs::sourceType, 0)),
            assignmentNode.getProperty(IDs::sourceIndex, -1),
            assignmentNode.getProperty(IDs::minValue, 0.0f),
            assignmentNode.getProperty(IDs::maxValue, 1.0f)
        };
    }
    
    juce::ValueTree findAssignment(const juce::String& parameterID) const
    {
        if (! state.isValid())
            return {};
        
        for (auto child : state)
        {
            if (child.hasType(IDs::assignment)
                && child[IDs::parameterID].toString() == parameterID)
                return child;
        }
        
        return {};
    }

    // On the message thread, after an edit or a preset load (through initialise)
    void rebuildSnapshot()
    {
        ModulateSynth::Assignments assignments {};

        if (state.isValid())
        {
            for (auto child : state)
            {
                if (! child.hasType(IDs::assignment))
                    continue;

                if (const auto index = Parameters::indexOf(child[IDs::parameterID].toString()))
                    assignments[*index] = toAssignment(child);
            }
        }

        const juce::SpinLock::ScopedLockType sl(snapshotLock);
        snapshot = assignments;
    }

    void edited()
    {
        rebuildSnapshot();

        if (onEdit)
            onEdit();
    }

    juce::ValueTree state;
    ModulateSynth::Assignments snapshot {};
    mutable juce::SpinLock snapshotLock;

    JUCE_DECLARE_NON_COPYABLE_WITH_LEAK_DETECTOR(ModulationManager)
};
