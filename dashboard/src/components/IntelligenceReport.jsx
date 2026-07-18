import React from "react";
import ProgressBar from "./ProgressBar";
import { Sparkles, ShieldAlert, Award, FileText, CheckCircle2, AlertTriangle, ArrowUpCircle } from "lucide-react";

export default function IntelligenceReport({ report, onApplyAutoFix }) {
  if (!report) {
    return (
      <div className="flex flex-col items-center justify-center p-8 bg-slate-900 border border-slate-800 rounded-2xl h-full text-gray-400">
        <Sparkles className="w-12 h-12 mb-4 text-emerald-500 animate-pulse" />
        <p className="text-center font-medium">Write content and click "Analyze Content" to generate an Intelligence Report.</p>
      </div>
    );
  }

  const {
    overallScore,
    status,
    moduleScores,
    strengths,
    weaknesses,
    priorityFixes,
    autoFixSuggestions,
    estimatedImprovements,
    decision,
    analysisTime,
    docInfo
  } = report;

  const getStatusConfig = (st) => {
    switch (st) {
      case "publish_immediate":
        return { label: "Ready to Publish", color: "text-[#4B6E4F] border-[#6F8F72]/20 bg-[#6F8F72]/10", desc: "This article meets high quality criteria and can be published immediately." };
      case "publish_with_suggestions":
        return { label: "Publish with Suggestions", color: "text-[#D97706] border-[#F2A65A]/20 bg-[#F2A65A]/10", desc: "This article meets publishing limits, but applying the listed improvements is recommended." };
      case "save_as_draft":
        return { label: "Draft Required", color: "text-[#D97706] border-[#F2A65A]/20 bg-[#F2A65A]/10", desc: "Score is below threshold. Please fix the priority recommendations to authorize publishing." };
      case "blocked":
      default:
        return { label: "Blocked / Do Not Publish", color: "text-red-650 border-red-500/20 bg-red-500/10", desc: "This article fails basic checks or contains duplicate copy. Correct the locks before continuing." };
    }
  };

  const statusConfig = getStatusConfig(status);

  return (
    <div className="text-[#1F2937] space-y-6">
      <div className="flex items-center justify-between border-b border-[#D8D2C8]/60 pb-4">
        <div>
          <h3 className="text-sm font-bold text-[#1F2937] flex items-center gap-2">
            <Award className="w-5 h-5 text-[#6F8F72]" />
            Content Intelligence Report
          </h3>
          <p className="text-[10px] text-gray-500 mt-1">Processed locally in {analysisTime}ms • Pure JS Engine</p>
        </div>
        <div className={`px-2.5 py-1 border rounded-lg text-[10px] font-bold ${statusConfig.color} animate-fade-in`}>
          {statusConfig.label}
        </div>
      </div>

      {/* Main Score Layout */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        <div className="md:col-span-4 flex flex-col items-center justify-center p-4 bg-white border border-[#D8D2C8] rounded-xl text-center shadow-sm">
          <div className="relative w-28 h-28 flex items-center justify-center">
            {/* SVG radial ring background */}
            <svg className="absolute w-full h-full transform -rotate-90" viewBox="0 0 100 100">
              <circle cx="50" cy="50" r="40" stroke="#ECE6DC" strokeWidth="8" fill="transparent" />
              <circle 
                cx="50" 
                cy="50" 
                r="40" 
                stroke={overallScore >= 80 ? "#6F8F72" : overallScore >= 60 ? "#F2A65A" : "#ef4444"} 
                strokeWidth="8" 
                fill="transparent" 
                strokeDasharray={`${2 * Math.PI * 40}`}
                strokeDashoffset={`${2 * Math.PI * 40 * (1 - overallScore / 100)}`}
                className="transition-all duration-1000"
              />
            </svg>
            <div className="flex flex-col items-center">
              <span className="text-2xl font-extrabold text-[#1F2937]">{overallScore}</span>
              <span className="text-[9px] uppercase tracking-wider text-gray-500 font-bold mt-0.5">Overall</span>
            </div>
          </div>
          <p className="text-[10px] text-gray-500 mt-3 leading-relaxed px-1">{statusConfig.desc}</p>
        </div>

        {/* Component Scores */}
        <div className="md:col-span-8 bg-white p-4 border border-[#D8D2C8] rounded-xl shadow-sm">
          <h4 className="text-[10px] font-bold uppercase tracking-wider text-gray-500 mb-3 flex items-center gap-1.5 border-b border-[#D8D2C8]/30 pb-2">
            <FileText className="w-3.5 h-3.5" /> Component Scores
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6">
            <ProgressBar value={moduleScores.readability} label="Readability" />
            <ProgressBar value={moduleScores.seo} label="SEO Quality" />
            <ProgressBar value={moduleScores.structure} label="Structure" />
            <ProgressBar value={moduleScores.humanValue} label="Human Value" />
            <ProgressBar value={moduleScores.searchIntent} label="Search Intent" />
            <ProgressBar value={moduleScores.originalValue} label="Original Value" />
            <ProgressBar value={moduleScores.experience} label="Experience" />
            <ProgressBar value={moduleScores.spam} label="Spam Signals" />
            <ProgressBar value={moduleScores.duplicate} label="Duplicate Score" />
            <ProgressBar value={moduleScores.aiSearchReadiness} label="AI Search Ready" />
          </div>
        </div>
      </div>

      {/* Estimated improvements panel */}
      {(estimatedImprovements.seo > 0 || estimatedImprovements.readability > 0 || estimatedImprovements.aiSearchReadiness > 0) && (
        <div className="bg-[#DCFCE7]/40 border border-[#6F8F72]/20 rounded-xl p-4 flex flex-wrap gap-4 items-center justify-between shadow-sm">
          <div className="flex items-center gap-2">
            <ArrowUpCircle className="w-5 h-5 text-[#6F8F72]" />
            <div>
              <h4 className="text-xs font-bold text-[#4B6E4F]">Estimated Quality Gains</h4>
              <p className="text-[10px] text-gray-500">Projected score boost if you address all priority fixes.</p>
            </div>
          </div>
          <div className="flex gap-3">
            {estimatedImprovements.seo > 0 && (
              <div className="bg-[#6F8F72]/10 px-2.5 py-1 rounded-lg border border-[#6F8F72]/20 text-center">
                <span className="block text-base font-extrabold text-[#4B6E4F]">+{estimatedImprovements.seo}</span>
                <span className="text-[9px] text-[#4B6E4F] font-semibold uppercase">SEO</span>
              </div>
            )}
            {estimatedImprovements.readability > 0 && (
              <div className="bg-[#6F8F72]/10 px-2.5 py-1 rounded-lg border border-[#6F8F72]/20 text-center">
                <span className="block text-base font-extrabold text-[#4B6E4F]">+{estimatedImprovements.readability}</span>
                <span className="text-[9px] text-[#4B6E4F] font-semibold uppercase">Readability</span>
              </div>
            )}
            {estimatedImprovements.aiSearchReadiness > 0 && (
              <div className="bg-[#6F8F72]/10 px-2.5 py-1 rounded-lg border border-[#6F8F72]/20 text-center">
                <span className="block text-base font-extrabold text-[#4B6E4F]">+{estimatedImprovements.aiSearchReadiness}</span>
                <span className="text-[9px] text-[#4B6E4F] font-semibold uppercase">AI Search</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Strengths & Weaknesses */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-4 bg-white border border-[#D8D2C8] rounded-xl shadow-sm">
          <h4 className="text-xs font-bold text-[#1F2937] mb-3 flex items-center gap-2 border-b border-[#D8D2C8]/30 pb-2">
            <CheckCircle2 className="w-4 h-4 text-[#6F8F72]" /> Top Strengths
          </h4>
          {strengths.length === 0 ? (
            <p className="text-[10px] text-gray-400 italic">No significant strengths logged.</p>
          ) : (
            <ul className="space-y-1.5">
              {strengths.map((str, idx) => (
                <li key={idx} className="text-[11px] text-[#1F2937] flex items-start gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#6F8F72] mt-1.5 flex-shrink-0"></span>
                  {str}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="p-4 bg-white border border-[#D8D2C8] rounded-xl shadow-sm">
          <h4 className="text-xs font-bold text-[#1F2937] mb-3 flex items-center gap-2 border-b border-[#D8D2C8]/30 pb-2">
            <AlertTriangle className="w-4 h-4 text-[#F2A65A]" /> Areas for Improvement
          </h4>
          {weaknesses.length === 0 ? (
            <p className="text-[10px] text-gray-400 italic">No warnings logged.</p>
          ) : (
            <ul className="space-y-1.5">
              {weaknesses.map((wk, idx) => (
                <li key={idx} className="text-[11px] text-[#1F2937] flex items-start gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#F2A65A] mt-1.5 flex-shrink-0"></span>
                  {wk}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* TipTap Document Structure Analysis */}
      {docInfo && (
        <div className="p-4 bg-white border border-[#D8D2C8] rounded-xl shadow-sm">
          <h4 className="text-xs font-bold text-[#1F2937] mb-3 flex items-center gap-2 border-b border-[#D8D2C8]/30 pb-2">
            <FileText className="w-4 h-4 text-[#6F8F72]" /> Document Structure Outline
          </h4>
          
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4 text-[11px]">
            <div className="bg-[#F5F1EA] p-2 rounded border border-[#D8D2C8]/60 text-center">
              <span className="text-gray-500 block mb-0.5">Word Count</span>
              <strong className="text-[#1F2937] text-xs">{docInfo.wordCount} words</strong>
            </div>
            <div className="bg-[#F5F1EA] p-2 rounded border border-[#D8D2C8]/60 text-center">
              <span className="text-gray-500 block mb-0.5">Reading Time</span>
              <strong className="text-[#1F2937] text-xs">{docInfo.readingTime} min</strong>
            </div>
            <div className="bg-[#F5F1EA] p-2 rounded border border-[#D8D2C8]/60 text-center">
              <span className="text-gray-500 block mb-0.5">Paragraphs</span>
              <strong className="text-[#1F2937] text-xs">{docInfo.paragraphsCount}</strong>
            </div>
            <div className="bg-[#F5F1EA] p-2 rounded border border-[#D8D2C8]/60 text-center">
              <span className="text-gray-500 block mb-0.5">Conclusion</span>
              <strong className={`text-xs ${docInfo.hasConclusion ? "text-[#4B6E4F]" : "text-[#D97706]"}`}>
                {docInfo.hasConclusion ? "Detected ✓" : "Missing ⚠️"}
              </strong>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-[10px] mb-4 text-gray-600 border-b border-[#D8D2C8]/30 pb-3">
            <div className="flex items-center gap-1">
              <span>🖼️ Images:</span>
              <strong className="text-[#1F2937]">{docInfo.images?.length || 0}</strong>
            </div>
            <div className="flex items-center gap-1">
              <span>📊 Tables:</span>
              <strong className="text-[#1F2937]">{docInfo.tablesCount || 0}</strong>
            </div>
            <div className="flex items-center gap-1">
              <span>💻 Code Blocks:</span>
              <strong className="text-[#1F2937]">{docInfo.codeBlocksCount || 0}</strong>
            </div>
            <div className="flex items-center gap-1">
              <span>📝 Lists:</span>
              <strong className="text-[#1F2937]">{docInfo.listsCount || 0}</strong>
            </div>
            <div className="flex items-center gap-1">
              <span>💬 Quotes:</span>
              <strong className="text-[#1F2937]">{docInfo.quotesCount || 0}</strong>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[11px] pt-1">
            <div>
              <span className="text-gray-500 block mb-1 font-bold">🔗 Internal Links ({docInfo.internalLinks?.length || 0})</span>
              {docInfo.internalLinks && docInfo.internalLinks.length > 0 ? (
                <ul className="list-disc pl-4 space-y-0.5 text-gray-600 text-[10px]">
                  {docInfo.internalLinks.slice(0, 3).map((link, idx) => (
                    <li key={idx} className="truncate">{link}</li>
                  ))}
                  {docInfo.internalLinks.length > 3 && <li className="text-[9px] text-gray-400">+{docInfo.internalLinks.length - 3} more</li>}
                </ul>
              ) : (
                <span className="text-[10px] text-[#D97706] font-semibold">No internal links found (Add for SEO)</span>
              )}
            </div>
            <div>
              <span className="text-gray-500 block mb-1 font-bold">🌍 External Links ({docInfo.externalLinks?.length || 0})</span>
              {docInfo.externalLinks && docInfo.externalLinks.length > 0 ? (
                <ul className="list-disc pl-4 space-y-0.5 text-gray-600 text-[10px]">
                  {docInfo.externalLinks.slice(0, 3).map((link, idx) => (
                    <li key={idx} className="truncate">{link}</li>
                  ))}
                  {docInfo.externalLinks.length > 3 && <li className="text-[9px] text-gray-400">+{docInfo.externalLinks.length - 3} more</li>}
                </ul>
              ) : (
                <span className="text-[10px] text-gray-400">No external citations found</span>
              )}
            </div>
          </div>

          {(docInfo.h2s?.length > 0 || docInfo.h3s?.length > 0) && (
            <div className="mt-3 pt-3 border-t border-[#D8D2C8]/40 text-[11px]">
              <span className="text-gray-500 block mb-1.5 font-bold">Heading Structure Outline:</span>
              <div className="max-h-28 overflow-y-auto space-y-1 pl-2 border-l border-[#6F8F72]/20 text-[10px] text-gray-600">
                {docInfo.h1s?.map((h, i) => <div key={`h1-${i}`} className="font-bold text-[#1F2937]">H1: {h}</div>)}
                {docInfo.h2s?.map((h, i) => <div key={`h2-${i}`} className="pl-2">H2: {h}</div>)}
                {docInfo.h3s?.map((h, i) => <div key={`h3-${i}`} className="pl-4 text-gray-400">H3: {h}</div>)}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Priority Fixes List */}
      <div>
        <h4 className="text-xs font-bold text-[#1F2937] uppercase tracking-wider mb-3 flex items-center gap-1.5">
          <ShieldAlert className="w-4 h-4 text-red-500" /> Priority Fixes
        </h4>
        {priorityFixes.length === 0 ? (
          <div className="p-4 text-center bg-white border border-[#D8D2C8] rounded-xl text-gray-500 text-xs font-semibold shadow-sm">
            🎉 Great job! No priority fixes required.
          </div>
        ) : (
          <div className="space-y-3">
            {priorityFixes.map((f, idx) => (
              <div key={idx} className="p-4 bg-white border border-[#D8D2C8] rounded-xl shadow-sm">
                <div className="flex flex-wrap justify-between items-start gap-2 mb-2">
                  <span className="text-xs font-bold text-red-650 flex items-center gap-1.5">
                    ❌ Problem: {f.problem}
                  </span>
                  <span className="text-[9px] font-bold text-[#4B6E4F] px-2 py-0.5 bg-[#6F8F72]/10 border border-[#6F8F72]/20 rounded">
                    {f.expectedImprovement}
                  </span>
                </div>
                <div className="pl-3 space-y-1 text-xs border-l border-[#D8D2C8] mt-2">
                  <p className="text-gray-500"><strong className="text-gray-700">Reason: </strong>{f.reason}</p>
                  <p className="text-[#1F2937]"><strong className="text-gray-700">How to Fix: </strong>{f.fix}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Auto Fix Recommendations */}
      {autoFixSuggestions.length > 0 && (
        <div className="border-t border-[#D8D2C8]/60 pt-4">
          <h4 className="text-xs font-bold text-[#1F2937] uppercase tracking-wider mb-2 flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-[#6F8F72]" /> Auto-Fix Suggestions
          </h4>
          <p className="text-[10px] text-gray-500 mb-3">Click any suggestion to run templates or formats on your text layout.</p>
          <div className="flex flex-wrap gap-2">
            {autoFixSuggestions.map((suggestion, idx) => (
              <button
                key={idx}
                onClick={() => onApplyAutoFix(suggestion)}
                className="px-2.5 py-1 bg-[#F5F1EA] border border-[#D8D2C8] hover:border-[#6F8F72]/50 hover:bg-[#ECE6DC] rounded-lg text-[10px] font-semibold text-[#1F2937] transition-all cursor-pointer"
              >
                + {suggestion}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
