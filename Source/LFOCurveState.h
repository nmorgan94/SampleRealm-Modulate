#pragma once

#include <juce_audio_processors/juce_audio_processors.h>
#include "dsp/ModulateSynth.h"

class LFOCurveState
{
public:
    LFOCurveState() = default;

    // Each edit to the state, but not initialise
    std::function<void()> onEdit;

    void initialise(juce::ValueTree treeState)
    {
        state = treeState;
        rebuildSnapshot();
    }
    
    std::vector<LfoCurve::Point> getCurvePoints(size_t lfoIndex) const
    {
        std::vector<LfoCurve::Point> points;
        auto curveNode = findCurve(static_cast<int>(lfoIndex));
        
        if (! curveNode.isValid())
            return points;
        
        points.reserve(static_cast<size_t>(curveNode.getNumChildren()));
        
        for (auto pointNode : curveNode)
        {
            // All the DSP keeps
            if (points.size() == LfoCurve::maxPoints)
                break;

            if (pointNode.hasType(IDs::point))
            {
                points.emplace_back(
                    static_cast<float>(pointNode.getProperty(IDs::x, 0.0f)),
                    static_cast<float>(pointNode.getProperty(IDs::y, 0.5f))
                );
            }
        }
        
        return points;
    }
    
    void setCurvePoints(size_t lfoIndex, const std::vector<LfoCurve::Point>& points)
    {
        LfoCurve::Points kept;
        kept.count = std::min(points.size(), LfoCurve::maxPoints);
        std::ranges::copy(std::span(points).first(kept.count), kept.points.begin());

        if (! state.isValid() || kept == snapshot[lfoIndex])
            return;

        auto curveNode = findOrCreateCurve(static_cast<int>(lfoIndex));
        curveNode.removeAllChildren(nullptr);

        for (const auto& point : kept.view())
        {
            juce::ValueTree pointNode(IDs::point);
            pointNode.setProperty(IDs::x, point.x, nullptr);
            pointNode.setProperty(IDs::y, point.y, nullptr);
            curveNode.addChild(pointNode, -1, nullptr);
        }

        edited();
    }

    // Safe from the audio thread
    ModulateSynth::Curves getCurves() const
    {
        const juce::SpinLock::ScopedLockType sl(snapshotLock);
        return snapshot;
    }

private:
    struct IDs
    {
        static inline const juce::Identifier curve { "LFOCurve" };
        static inline const juce::Identifier point { "Point" };
        static inline const juce::Identifier index { "index" };
        static inline const juce::Identifier x { "x" };
        static inline const juce::Identifier y { "y" };
    };
    
    juce::ValueTree findCurve(int lfoIndex) const
    {
        if (! state.isValid())
            return {};
        
        for (auto child : state)
        {
            if (child.hasType(IDs::curve)
                && static_cast<int>(child.getProperty(IDs::index, -1)) == lfoIndex)
                return child;
        }
        
        return {};
    }
    
    juce::ValueTree findOrCreateCurve(int lfoIndex)
    {
        auto curveNode = findCurve(lfoIndex);
        if (curveNode.isValid())
            return curveNode;
        
        curveNode = juce::ValueTree(IDs::curve);
        curveNode.setProperty(IDs::index, lfoIndex, nullptr);
        state.addChild(curveNode, -1, nullptr);
        return curveNode;
    }

    void rebuildSnapshot()
    {
        ModulateSynth::Curves curves {};

        for (size_t i = 0; i < curves.size(); ++i)
        {
            const auto points = getCurvePoints(i);
            auto& curve = curves[i];
            curve.count = points.size();
            std::ranges::copy(points, curve.points.begin());
        }

        const juce::SpinLock::ScopedLockType sl(snapshotLock);
        snapshot = curves;
    }

    void edited()
    {
        rebuildSnapshot();

        if (onEdit)
            onEdit();
    }
    
    juce::ValueTree state;
    ModulateSynth::Curves snapshot {};
    mutable juce::SpinLock snapshotLock;
    
    JUCE_DECLARE_NON_COPYABLE_WITH_LEAK_DETECTOR(LFOCurveState)
};
