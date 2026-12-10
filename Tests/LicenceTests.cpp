#include <catch2/catch_test_macros.hpp>

#include "TestHelpers.h"

// Only with PLUGIN_LICENSING=moonbase. The other tests run licensed
#if JUCE_MODULE_AVAILABLE_moonbase

using namespace TestHelpers;

//==============================================================================
TEST_CASE ("A note is heard only with a licence", "[licence]")
{
    CHECK (peakOfANote<AudioPluginAudioProcessor>() > 0.0f);

    const Unlicensed unlicensed;

    CHECK (peakOfANote<AudioPluginAudioProcessor>() == 0.0f);
}

#endif
