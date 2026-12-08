#include "MoonbaseLicence.h"

#if JUCE_MODULE_AVAILABLE_moonbase_licensing

#include <BinaryData.h>

namespace
{
    using namespace moonbase::juce_integration;

    // From Moonbase's dashboard: the account's address and public key, and the product's id. None is a secret.
    // While one is empty the panel says which, and the plugin is silent
    constexpr auto endpoint = "";
    constexpr auto productId = "";
    constexpr auto publicKey = "";

    std::optional<bool> offlineLicensed;

    struct Typefaces
    {
        juce::Typeface::Ptr regular, bold;
    };

    ActivationConfig makeConfig()
    {
        ActivationConfig config;

        if (! offlineLicensed.has_value())
        {
            config.endpoint = endpoint;
            config.productId = productId;
            config.publicKey = publicKey;
        }

        // How long a licence lasts without Moonbase being reached
        config.onlineGracePeriod = std::chrono::hours (24 * 14);

        // As ui/src/styles.css
        const juce::Colour background (0xff060707), widget (0xff0e1413), accent (0xff5df2a0), pale (0xffd3ffe4);

        config.accent = accent;
        config.palette.onAccent = background;
        config.palette.backgroundTop = widget;
        config.palette.backgroundMid = background;
        config.palette.backgroundBottom = background;
        config.palette.panelTop = widget;
        config.palette.panelMid = widget.interpolatedWith (background, 0.5f);
        config.palette.panelBottom = background;
        config.palette.link = pale;
        config.palette.glow = accent;

        // Nothing moves while the panel waits
        config.reduceMotion = true;

        // Made when a panel first draws, once for every instance
        config.fonts.makeFont = [typefaces = juce::SharedResourcePointer<Typefaces>()] (ActivationFonts::Role role, float height)
        {
            if (role == ActivationFonts::Role::mono)
                return juce::Font (juce::FontOptions (juce::Font::getDefaultMonospacedFontName(), height, juce::Font::plain));

            if (typefaces->regular == nullptr)
            {
                typefaces->regular = juce::Typeface::createSystemTypefaceFor (BinaryData::OrbitronVariable_ttf, BinaryData::OrbitronVariable_ttfSize);

                if (typefaces->regular != nullptr)
                {
                    const std::array boldWeight { juce::FontVariableSetting { "wght", 700.0f } };
                    typefaces->bold = typefaces->regular->cloneWithVariableSettings (boldWeight);
                }
            }

            const auto& typeface = role == ActivationFonts::Role::heading ? typefaces->bold : typefaces->regular;

            if (typeface == nullptr)
                return juce::Font (juce::FontOptions (height));

            return juce::Font (juce::FontOptions (typeface).withHeight (height));
        };

        return config;
    }
}

MoonbaseLicence::MoonbaseLicence()
    : controller (makeConfig())
{
    if (offlineLicensed.has_value())
    {
        if (*offlineLicensed)
            controller.setPreviewState (ActivationController::Screen::Details, moonbase::license {});

        return;
    }

    controller.addChangeListener (this);
    controller.start();
    changeListenerCallback (nullptr);
}

void MoonbaseLicence::changeListenerCallback (juce::ChangeBroadcaster*)
{
    // Moonbase's first read of the stored licence. A product that isn't set has none
    checking = controller.screen() == ActivationController::Screen::Loading;
}

bool MoonbaseLicence::open() const
{
    return checking || controller.licensedFlag();
}

void MoonbaseLicence::stayOffline (bool licensed)
{
    offlineLicensed = licensed;
}

void MoonbaseLicence::prepare (double sampleRate)
{
    gate.prepare (sampleRate);
    gate.reset (open());
}

void MoonbaseLicence::process (juce::AudioBuffer<float>& buffer)
{
    gate.process (buffer.getArrayOfWritePointers(), buffer.getNumChannels(), buffer.getNumSamples(), open());
}

void MoonbaseLicence::addTo (WebViewEditor::Plugin& plugin)
{
    plugin.withOptions = [this, withOwnOptions = std::move (plugin.withOptions)] (juce::WebBrowserComponent::Options options)
    {
        if (withOwnOptions != nullptr)
            options = withOwnOptions (std::move (options));

        // As showLicence in ui/src/plugin/index.tsx
        return options.withNativeFunction ("licenceShow", [this] (const juce::Array<juce::var>&, juce::WebBrowserComponent::NativeFunctionCompletion complete)
        {
            complete ({});

            if (panel != nullptr)
                panel->appear();
        });
    };

    plugin.makeOverlay = [this]
    {
        auto made = std::make_unique<ActivationComponent> (controller);
        made->onClose = [shown = made.get()] { shown->dismiss(); };
        panel = made.get();

        return made;
    };
}

#endif
