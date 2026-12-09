#include "MoonbaseLicence.h"

#if JUCE_MODULE_AVAILABLE_moonbase_licensing

#include <BinaryData.h>

namespace
{
    using namespace moonbase::juce_integration;

    // From Moonbase's dashboard: the account's address and public key, and the product's id. None is a secret.
    // While one is empty the panel says which, and the plugin is silent
    constexpr auto endpoint = "https://samplerealm.moonbase.sh";
    constexpr auto productId = "samplerealm-modulate";
    constexpr auto publicKey = R"(-----BEGIN RSA PUBLIC KEY-----
MIIBigKCAYEAvd/5jn9e/OJijY7Sgti3lHq6IUUm/RMX/8nfHpb85hEVTxSIVk4A
Tw0CLxDHyykcp6Ovi4X/xzqJYoroA8SEtw6KgHxwUPqsZgpA8FoVC4MevYFB3Xlz
PgHM02p7M/Y7CFCut0RqBgXeb6bjA9teTJKIRLurL2X1QrXk7Is1ovSqSeiHM6lE
Z6GJfBiiEjuG7+IQlYn00Iv8kDs/7K2P4rxjuqH7zXnmrJ/JSPRanNLOK9ZRcetI
a0oLaJIZ1x+pwvwCukLKsVmSDoE/fUQk5/KgRg/7KmVY166oEdpvi63aEK80LxlI
mbgeBPQeb31HVPuy6Pd6aFSzRkkwqYdESPcBrZXnupr/njzDzEDGMUyfIB/eReAx
0e+esqPJYMoJGkiYxj82CzG2onXyVQvGCOqO8uOWY4GuQsewXe/jo1Mic1KlFkCi
HWGvhYb+ENpE923trFC1nxqE25QL+7w3NKVky2rQXjshJNWwxdIBE95j44DkI7ca
se64cUZth8o9AgMBAAE=
-----END RSA PUBLIC KEY-----)";

    // A plugin that costs nothing offers no trial
    constexpr bool isFree = PLUGIN_IS_FREE;

    std::optional<bool> offlineLicensed;

    // By any instance, until one holds a licence
    bool askedForTrial = false;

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

        // Moonbase's own page while empty
        config.activationUrl = juce::URL (PLUGIN_OFFLINE_PAGE);

        // Beside the presets. Moonbase's own place on a Mac is outside Application Support
        config.licenseFile = PresetManager::getDefaultUserDirectory (JucePlugin_Manufacturer, JucePlugin_Name)
                                 .getSiblingFile ("license.mb");

        // How long a licence lasts without Moonbase being reached
        config.onlineGracePeriod = std::chrono::hours (24 * 14);

        // Each check is billed. Activating and starting a trial don't wait for it
        config.onlineCheckInterval = std::chrono::hours (24);

        // The output plays while the first check waits, so it doesn't wait long
        config.httpConnectTimeout = std::chrono::seconds (5);
        config.httpRequestTimeout = std::chrono::seconds (10);

        // A new version is offered in the licence panel, not put over the editor
        config.autoPresentUpdate = false;

        // The button's page also starts the trial of a plugin that is sold
        if (isFree)
        {
            config.strings.welcomeBody = JucePlugin_Name " is free. Activate it through your " JucePlugin_Manufacturer " account.";
            config.strings.activateOnline = "Activate";
        }
        else
        {
            config.strings.welcomeBody = "Start a free trial or activate your license through your " JucePlugin_Manufacturer " account.";
            config.strings.activateOnline = "Try or activate";
        }

        // The website's, as the panel is the company's and not the plugin's
        const juce::Colour background (0xff0d0916), widget (0xff1a1530), thumb (0xffa855f7), accent (0xffec4899);

        config.logo = juce::Drawable::createFromImageData (BinaryData::Logo_svg, BinaryData::Logo_svgSize);
        config.accent = thumb;
        config.palette.backgroundTop = widget;
        config.palette.backgroundMid = background;
        config.palette.backgroundBottom = background;
        config.palette.panelTop = widget;
        config.palette.panelMid = widget.interpolatedWith (background, 0.5f);
        config.palette.panelBottom = background;
        config.palette.link = accent;
        config.palette.glow = thumb;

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
    : controller (makeConfig()),
      trialStarted (controller.config().resolvedLicenseFile().getSiblingFile ("trial-started"))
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

    if (const auto& licence = controller.license())
    {
        askedForTrial = false;

        if (licence->trial)
            trialStarted.create();

        return;
    }

    if (isFree || askedForTrial)
        return;

    // A computer taken off its licence gets back what is left of a trial it had started. Moonbase removes a
    // licence that was revoked and keeps any other it refuses, which a trial must not replace
    const auto revoked = controller.lockReason() == LockReason::Invalid
                         && ! controller.config().resolvedLicenseFile().existsAsFile();

    if (! revoked || ! trialStarted.existsAsFile())
        return;

    askedForTrial = true;
    controller.requestTrial ([this] (bool started, const juce::String&)
    {
        // Back to why the licence was refused, and the button
        if (! started && controller.screen() == ActivationController::Screen::Error)
            controller.showWelcome();
    });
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
