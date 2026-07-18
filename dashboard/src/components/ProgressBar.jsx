import React from "react";

export default function ProgressBar({ value, label }) {
  const getBarColor = (score) => {
    if (score < 60) return "bg-red-500";
    if (score < 80) return "bg-[#F2A65A]"; // Brand CTA Warm Orange
    return "bg-[#6F8F72]"; // Brand Primary Sage Green
  };

  const getTextColor = (score) => {
    if (score < 60) return "text-red-650";
    if (score < 80) return "text-[#D97706]"; // darker orange for accessibility/contrast
    return "text-[#4B6E4F]"; // darker green
  };

  return (
    <div className="mb-3">
      <div className="flex justify-between items-center mb-0.5 text-xs font-semibold">
        <span className="text-[#1F2937] capitalize">{label.replace(/([A-Z])/g, " $1")}</span>
        <span className={`${getTextColor(value)} font-bold`}>{value}%</span>
      </div>
      <div className="w-full bg-[#ECE6DC] rounded-full h-2 overflow-hidden border border-[#D8D2C8]/30">
        <div 
          className={`h-full rounded-full transition-all duration-750 ${getBarColor(value)}`} 
          style={{ width: `${value}%` }}
        ></div>
      </div>
    </div>
  );
}
