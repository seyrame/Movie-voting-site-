import { useMemo } from "react";
import { motion } from "framer-motion";

interface ConfettiProps {
  count?: number;
}

const COLORS = ["#e50914", "#f5c518", "#ffffff", "#34d399", "#60a5fa"];

function randomBetween(min: number, max: number) {
  return Math.random() * (max - min) + min;
}

export function Confetti({ count = 60 }: ConfettiProps) {
  const pieces = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        id: i,
        left: randomBetween(0, 100),
        delay: randomBetween(0, 1.2),
        duration: randomBetween(2.2, 3.8),
        size: randomBetween(6, 12),
        color: COLORS[i % COLORS.length],
        rotate: randomBetween(-180, 180),
        drift: randomBetween(-40, 40),
      })),
    [count],
  );

  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 z-20 overflow-hidden"
    >
      {pieces.map((p) => (
        <motion.span
          key={p.id}
          className="absolute top-[-2rem] block rounded-sm"
          style={{
            left: `${p.left}%`,
            width: p.size,
            height: p.size * 0.5,
            backgroundColor: p.color,
            rotate: p.rotate,
          }}
          initial={{ y: "-10vh", opacity: 1 }}
          animate={{
            y: "110vh",
            x: p.drift,
            rotate: p.rotate * 3,
            opacity: [1, 1, 0.6],
          }}
          transition={{
            delay: p.delay,
            duration: p.duration,
            repeat: Infinity,
            ease: "easeIn",
          }}
        />
      ))}
    </div>
  );
}
