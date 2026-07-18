import React, { useState, useEffect } from "react";
import { getEngineSettings, saveEngineSettings } from "../firebase/client";
import { Settings, Save, Check, RefreshCw } from "lucide-react";

export default function AdminPanel({ showStatusModal }) {
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    async function loadSettings() {
      const data = await getEngineSettings();
      setSettings(data);
      setLoading(false);
    }
    loadSettings();
  }, []);

  const handleInputChange = (field, value) => {
    setSettings(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleModuleToggle = (moduleKey) => {
    setSettings(prev => ({
      ...prev,
      enabledModules: {
        ...prev.enabledModules,
        [moduleKey]: !prev.enabledModules[moduleKey]
      }
    }));
  };

  const handleWeightChange = (metricKey, value) => {
    setSettings(prev => ({
      ...prev,
      weights: {
        ...prev.weights,
        [metricKey]: parseInt(value, 10) || 0
      }
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSaveSuccess(false);
    try {
      await saveEngineSettings(settings);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      if (showStatusModal) {
        showStatusModal("failed", "Failed to save settings: " + err.message);
      } else {
        alert("Failed to save settings: " + err.message);
      }
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center p-12 text-gray-400">
        <RefreshCw className="w-8 h-8 mb-4 animate-spin text-emerald-500" />
        <p className="font-semibold">Loading engine configuration...</p>
      </div>
    );
  }

  return (
    <div className="bg-slate-950 border border-slate-800 rounded-2xl p-6 shadow-xl text-gray-200">
      <div className="flex items-center justify-between border-b border-slate-800 pb-4 mb-6">
        <h3 className="text-lg font-bold text-white flex items-center gap-2">
          <Settings className="w-5 h-5 text-emerald-400" />
          Engine Configuration Panel
        </h3>
        <span className="text-xs text-gray-400">Updates live dynamically without codebase changes</span>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Thresholds & Word Counts */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-4 bg-slate-900/40 p-4 border border-slate-800/60 rounded-xl">
            <h4 className="text-sm font-bold text-white mb-2">Publishing Thresholds</h4>
            
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-gray-400 mb-1.5">Publish Threshold Score</label>
                <input 
                  type="number" 
                  min="0" max="100"
                  value={settings.publishingThreshold}
                  onChange={(e) => handleInputChange("publishingThreshold", parseInt(e.target.value, 10))}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-400 mb-1.5">Draft Threshold Score</label>
                <input 
                  type="number" 
                  min="0" max="100"
                  value={settings.draftThreshold}
                  onChange={(e) => handleInputChange("draftThreshold", parseInt(e.target.value, 10))}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-400 mb-1.5">Duplicate Comparison Limit (%)</label>
              <input 
                type="number" 
                min="0" max="100"
                value={Math.round(settings.duplicateThreshold * 100)}
                onChange={(e) => handleInputChange("duplicateThreshold", parseFloat((e.target.value / 100).toFixed(2)))}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
              />
              <span className="text-[10px] text-gray-400 mt-1 block">Similarity score above this percentage blocks publication.</span>
            </div>
          </div>

          <div className="space-y-4 bg-slate-900/40 p-4 border border-slate-800/60 rounded-xl">
            <h4 className="text-sm font-bold text-white mb-2">Word Count Constraints</h4>
            
            <div>
              <label className="block text-xs font-semibold text-gray-400 mb-1.5">Minimum Word Limit</label>
              <input 
                type="number" 
                value={settings.minWordCount}
                onChange={(e) => handleInputChange("minWordCount", parseInt(e.target.value, 10))}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-400 mb-1.5">Maximum Word Limit</label>
              <input 
                type="number" 
                value={settings.maxWordCount}
                onChange={(e) => handleInputChange("maxWordCount", parseInt(e.target.value, 10))}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>
        </div>

        {/* Dynamic Weights List */}
        <div className="bg-slate-900/40 p-4 border border-slate-800/60 rounded-xl">
          <h4 className="text-sm font-bold text-white mb-3">Scoring Weights Matrix</h4>
          <p className="text-xs text-gray-400 mb-4">Set weights for overall index compilation score. Zero turns metric impact off.</p>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
            {Object.entries(settings.weights).map(([key, val]) => (
              <div key={key}>
                <label className="block text-[10px] uppercase font-bold text-gray-400 mb-1.5 truncate">
                  {key.replace(/([A-Z])/g, " $1")}
                </label>
                <input 
                  type="number" 
                  min="0" max="100"
                  value={val}
                  onChange={(e) => handleWeightChange(key, e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500 font-semibold"
                />
              </div>
            ))}
          </div>
        </div>

        {/* Enabled Modules Checkboxes */}
        <div className="bg-slate-900/40 p-4 border border-slate-800/60 rounded-xl">
          <h4 className="text-sm font-bold text-white mb-3">Enable/Disable Evaluation Modules</h4>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {Object.entries(settings.enabledModules).map(([key, val]) => (
              <label 
                key={key} 
                className="flex items-center gap-2.5 p-2 border border-slate-800/60 hover:bg-slate-900 rounded-lg cursor-pointer text-xs select-none transition-all"
              >
                <input 
                  type="checkbox"
                  checked={val}
                  onChange={() => handleModuleToggle(key)}
                  className="rounded bg-slate-800 border-slate-750 text-emerald-500 focus:ring-emerald-500/50 cursor-pointer"
                />
                <span className="text-gray-300 font-medium capitalize">{key.replace(/([A-Z])/g, " $1")}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className={`px-5 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2 cursor-pointer transition-all ${
              saveSuccess 
                ? "bg-emerald-500 text-white" 
                : "bg-emerald-600 hover:bg-emerald-500 text-white active:scale-95 disabled:opacity-50"
            }`}
          >
            {saving ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" /> Saving Configuration...
              </>
            ) : saveSuccess ? (
              <>
                <Check className="w-4 h-4" /> Configuration Saved!
              </>
            ) : (
              <>
                <Save className="w-4 h-4" /> Save Configuration
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
