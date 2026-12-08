#pragma once

#include <PluginTestHelpers.h>

#include "PluginProcessor.h"

//==============================================================================
namespace TestHelpers
{
   #if JUCE_MODULE_AVAILABLE_moonbase_licensing
    // Licensed, and Moonbase is never asked
    inline const bool licenceOffline = (MoonbaseLicence::stayOffline (true), true);
   #endif

    using ProcessorFixture = PreparedProcessor<AudioPluginAudioProcessor>;
}
