import React, { useRef, useState, useCallback, useEffect } from 'react';

interface KnobProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  color?: string;
  size?: number;
  onChange: (value: number) => void;
}

export const Knob: React.FC<KnobProps> = ({
  label,
  value,
  min,
  max,
  step = 1,
  unit = '',
  color = '#06b6d4',
  size = 48,
  onChange,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const startYRef = useRef<number>(0);
  const startValRef = useRef<number>(0);

  const normalized = Math.max(0, Math.min(1, (value - min) / (max - min || 1)));
  // Angle: -135deg to +135deg (total 270 deg)
  const angle = -135 + normalized * 270;

  const handleMouseDown = (e: React.MouseEvent) => {
    setIsDragging(true);
    startYRef.current = e.clientY;
    startValRef.current = value;
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length > 0) {
      setIsDragging(true);
      startYRef.current = e.touches[0].clientY;
      startValRef.current = value;
    }
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const delta = -Math.sign(e.deltaY) * (step || (max - min) / 100);
    const next = Math.max(min, Math.min(max, value + delta));
    onChange(Number(next.toFixed(2)));
  };

  const updateValueFromDelta = useCallback(
    (currentY: number) => {
      const deltaY = startYRef.current - currentY;
      const sensitivity = 180; // pixels to travel from min to max
      const valueRange = max - min;
      const change = (deltaY / sensitivity) * valueRange;
      let next = startValRef.current + change;
      if (step) {
        next = Math.round(next / step) * step;
      }
      next = Math.max(min, Math.min(max, next));
      onChange(Number(next.toFixed(2)));
    },
    [max, min, onChange, step]
  );

  useEffect(() => {
    if (!isDragging) return;

    const handleMouseMove = (e: MouseEvent) => {
      updateValueFromDelta(e.clientY);
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 0) {
        updateValueFromDelta(e.touches[0].clientY);
      }
    };

    const handleEnd = () => {
      setIsDragging(false);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleEnd);
    window.addEventListener('touchmove', handleTouchMove);
    window.addEventListener('touchend', handleEnd);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleEnd);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleEnd);
    };
  }, [isDragging, updateValueFromDelta]);

  // Display value formatting
  const displayVal =
    max >= 1000 && unit === 'Hz'
      ? `${(value / 1000).toFixed(1)}k`
      : Number.isInteger(value)
      ? value
      : value.toFixed(1);

  return (
    <div
      className="flex flex-col items-center select-none group cursor-ns-resize"
      onWheel={handleWheel}
      title={`${label}: ${value}${unit}`}
    >
      <div
        className="relative flex items-center justify-center"
        style={{ width: size, height: size }}
        onMouseDown={handleMouseDown}
        onTouchStart={handleTouchStart}
      >
        {/* Outer Ring Track */}
        <svg className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none" viewBox="0 0 48 48">
          <circle
            cx="24"
            cy="24"
            r="20"
            fill="none"
            stroke="#1e2430"
            strokeWidth="3.5"
            strokeDasharray="94.2"
            strokeDashoffset="23.55"
            strokeLinecap="round"
          />
          {/* Active Arc */}
          <circle
            cx="24"
            cy="24"
            r="20"
            fill="none"
            stroke={color}
            strokeWidth="3.5"
            strokeDasharray="94.2"
            strokeDashoffset={94.2 - normalized * 70.65}
            strokeLinecap="round"
            className="transition-all duration-75"
          />
        </svg>

        {/* Knob Body */}
        <div
          className={`w-8 h-8 rounded-full bg-zinc-900 border border-zinc-700/80 shadow-md flex items-center justify-center transition-transform ${
            isDragging ? 'border-cyan-400 ring-2 ring-cyan-500/20 scale-105' : 'group-hover:border-zinc-500'
          }`}
          style={{
            transform: `rotate(${angle}deg)`,
          }}
        >
          {/* Indicator Dot/Line */}
          <div
            className="w-1 h-2.5 rounded-full -translate-y-2"
            style={{ backgroundColor: color }}
          />
        </div>
      </div>

      {/* Label and Value */}
      <span className="text-[10px] font-medium tracking-tight text-zinc-400 mt-1 uppercase truncate max-w-[64px] text-center">
        {label}
      </span>
      <span className="text-[11px] font-mono font-semibold text-zinc-200">
        {displayVal}
        <span className="text-[9px] text-zinc-500 ml-0.5">{unit}</span>
      </span>
    </div>
  );
};
