const MESSAGES = ['NÓMADA LOW 01', 'NUEVA TEMPORADA', 'ENVÍOS A TODA COLOMBIA'];

/** Franja negra inclinada con un marquee infinito (dos mitades idénticas se repiten sin cortes). */
export const MarqueeBand = () => (
  <div
    aria-hidden="true"
    className="relative z-[2] -mx-3 -mt-6 flex h-[46px] -rotate-[2.5deg] items-center overflow-hidden bg-ink text-white shadow-[0_10px_24px_-14px_rgba(22,18,14,.7)] lg:mx-0"
  >
    <div className="nm-marquee nm-disp whitespace-nowrap text-[13px] font-bold tracking-[.06em]">
      {[0, 1].map((half) => (
        <span key={half}>
          {[...MESSAGES, ...MESSAGES].map((text, i) => (
            <span key={i}>
              {text}
              <span className="nm-star">✦</span>
            </span>
          ))}
        </span>
      ))}
    </div>
  </div>
);
