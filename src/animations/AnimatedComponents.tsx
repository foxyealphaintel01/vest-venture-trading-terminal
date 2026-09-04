import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

interface AnimatedNumberProps {
  value: number;
  decimals?: number;
  className?: string;
  prefix?: string;
  suffix?: string;
}

export function AnimatedNumber({
  value,
  decimals = 2,
  className = '',
  prefix = '',
  suffix = '',
}: AnimatedNumberProps) {
  const reduceMotion = useReducedMotion();
  const [displayValue, setDisplayValue] = useState(value);
  const prevRef = useRef(value);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (reduceMotion) {
      setDisplayValue(value);
      prevRef.current = value;
      return;
    }

    const start = prevRef.current;
    const end = value;
    if (start === end) return;

    const duration = 400;
    const startTime = performance.now();

    const animate = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = start + (end - start) * eased;
      setDisplayValue(current);
      if (progress < 1) {
        rafRef.current = requestAnimationFrame(animate);
      } else {
        prevRef.current = end;
      }
    };

    rafRef.current = requestAnimationFrame(animate);

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [value, reduceMotion]);

  const formatted = displayValue.toLocaleString('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

  return (
    <span className={className}>
      {prefix}{formatted}{suffix}
    </span>
  );
}

interface AnimatedPercentageProps {
  value: number;
  className?: string;
}

export function AnimatedPercentage({ value, className = '' }: AnimatedPercentageProps) {
  const reduceMotion = useReducedMotion();
  const sign = value >= 0 ? '+' : '';
  const formatted = `${sign}${value.toFixed(2)}%`;

  if (reduceMotion) {
    return <span className={className}>{formatted}</span>;
  }

  return (
    <motion.span
      key={value.toFixed(2)}
      initial={{ opacity: 0.5, y: -2 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className={className}
    >
      {formatted}
    </motion.span>
  );
}

interface PriceFlashProps {
  value: number;
  children: React.ReactNode;
  className?: string;
}

export function PriceFlash({ value, children, className = '' }: PriceFlashProps) {
  const reduceMotion = useReducedMotion();
  const prevRef = useRef(value);
  const [flashColor, setFlashColor] = useState('');

  useEffect(() => {
    if (reduceMotion) return;
    if (value > prevRef.current) {
      setFlashColor('text-emerald-400');
    } else if (value < prevRef.current) {
      setFlashColor('text-red-400');
    }
    prevRef.current = value;
    const timer = setTimeout(() => setFlashColor(''), 600);
    return () => clearTimeout(timer);
  }, [value, reduceMotion]);

  return (
    <span className={`${className} ${flashColor} transition-colors duration-500`}>
      {children}
    </span>
  );
}

interface LivePulseProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

export function LivePulse({ className = '', size = 'sm' }: LivePulseProps) {
  const reduceMotion = useReducedMotion();
  const dotSize = size === 'sm' ? 'w-1.5 h-1.5' : size === 'md' ? 'w-2 h-2' : 'w-2.5 h-2.5';

  if (reduceMotion) {
    return <span className={`${dotSize} rounded-full bg-emerald-400 inline-block ${className}`} />;
  }

  return (
    <span className={`relative inline-flex ${dotSize} ${className}`}>
      <motion.span
        className="absolute inline-flex w-full h-full rounded-full bg-emerald-400"
        animate={{ scale: [1, 2.5], opacity: [0.8, 0] }}
        transition={{ duration: 1.5, repeat: Infinity, ease: 'easeOut' }}
      />
      <span className="relative inline-flex w-full h-full rounded-full bg-emerald-400" />
    </span>
  );
}

interface FadeInProps {
  children: React.ReactNode;
  delay?: number;
  className?: string;
  y?: number;
}

export function FadeIn({ children, delay = 0, className = '', y = 10 }: FadeInProps) {
  const reduceMotion = useReducedMotion();

  if (reduceMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay, ease: 'easeOut' }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

interface SlideUpProps {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}

export function SlideUp({ children, delay = 0, className = '' }: SlideUpProps) {
  const reduceMotion = useReducedMotion();

  if (reduceMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

interface StaggerTextProps {
  text: string;
  className?: string;
  stagger?: number;
  delay?: number;
}

export function StaggerText({ text, className = '', stagger = 0.04, delay = 0 }: StaggerTextProps) {
  const reduceMotion = useReducedMotion();

  if (reduceMotion) {
    return <span className={className}>{text}</span>;
  }

  const words = text.split(' ');

  return (
    <span className={className}>
      {words.map((word, wi) => (
        <span key={wi} className="inline-block">
          {word.split('').map((char, ci) => (
            <motion.span
              key={`${wi}-${ci}`}
              className="inline-block"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.3,
                delay: delay + (wi * 3 + ci) * stagger,
                ease: 'easeOut',
              }}
            >
              {char}
            </motion.span>
          ))}
          {wi < words.length - 1 && <span>&nbsp;</span>}
        </span>
      ))}
    </span>
  );
}
