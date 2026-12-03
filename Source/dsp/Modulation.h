#pragma once

#include <juce_core/juce_core.h>
#include <algorithm>
#include <span>

//==============================================================================
// A parameter's routing from an LFO or envelope. The range is in the parameter's 0..1 proportion,
// and may run past its ends, which keeps its depth
namespace Modulation
{
    inline constexpr int numSources = 4;

    // Saved by number in sessions
    enum class Source
    {
        None = 0,
        LFO,
        Envelope
    };

    inline Source sourceFromNumber(int number)
    {
        switch (number)
        {
            case 1:  return Source::LFO;
            case 2:  return Source::Envelope;
            default: return Source::None;
        }
    }

    struct Assignment
    {
        Source sourceType = Source::None;
        int sourceIndex = -1;
        float minValue = 0.0f;
        float maxValue = 1.0f;

        bool isAssigned() const { return sourceType != Source::None && sourceIndex >= 0 && sourceIndex < numSources; }
        bool isLFO() const { return sourceType == Source::LFO; }
        bool isEnvelope() const { return sourceType == Source::Envelope; }

        bool operator==(const Assignment& other) const
        {
            return sourceType == other.sourceType && sourceIndex == other.sourceIndex
                && juce::exactlyEqual(minValue, other.minValue) && juce::exactlyEqual(maxValue, other.maxValue);
        }
    };

    inline bool isSourceAssigned(std::span<const Assignment> assignments, Source sourceType, int sourceIndex)
    {
        return std::ranges::any_of(assignments, [&](const Assignment& assignment)
        {
            return assignment.isAssigned() && assignment.sourceType == sourceType && assignment.sourceIndex == sourceIndex;
        });
    }

    // The source's value (0..1) scaled into the part of the range the parameter has
    inline float modulatedProportion(const Assignment& assignment, float sourceValue)
    {
        const auto min = juce::jlimit(0.0f, 1.0f, assignment.minValue);
        const auto max = juce::jlimit(0.0f, 1.0f, assignment.maxValue);
        return juce::jlimit(0.0f, 1.0f, min + sourceValue * (max - min));
    }
}
