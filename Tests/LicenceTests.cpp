#include <catch2/catch_test_macros.hpp>

#include "TestHelpers.h"

// Only with PLUGIN_LICENSING=moonbase. The other tests run licensed
#if JUCE_MODULE_AVAILABLE_moonbase_licensing

using namespace TestHelpers;

namespace
{
    float peakOfANote()
    {
        ProcessorFixture fixture;
        juce::AudioBuffer<float> buffer (2, blockSize);

        buffer.clear();
        process (fixture.processor, buffer, juce::MidiMessage::noteOn (1, 60, 1.0f));
        auto peak = buffer.getMagnitude (0, blockSize);

        for (int block = 0; block < 8; ++block)
        {
            buffer.clear();
            process (fixture.processor, buffer);
            peak = juce::jmax (peak, buffer.getMagnitude (0, blockSize));
        }

        return peak;
    }
}

//==============================================================================
TEST_CASE ("A note is heard only with a licence", "[licence]")
{
    CHECK (peakOfANote() > 0.0f);

    MoonbaseLicence::stayOffline (false);
    const juce::ScopeGuard licensedAgain { [] { MoonbaseLicence::stayOffline (true); } };

    CHECK (peakOfANote() == 0.0f);
}

#endif
