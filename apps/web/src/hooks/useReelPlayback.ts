import { useCallback, useEffect, useRef, useState } from "react";

export function useReelPlayback(videoUrl: string) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const desired = useRef(false);
  const manualPause = useRef(false);
  const sequence = useRef(0);
  const mounted = useRef(false);

  const [isPlaying, setIsPlaying] = useState(false);
  const [blocked, setBlocked] = useState(false);

  const play = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;

    desired.current = true;
    const request = ++sequence.current;
    setBlocked(false);

    void video.play()
      .then(() => {
        if (!mounted.current || !desired.current ||
            request !== sequence.current) {
          if (!desired.current || !mounted.current) {
            video.pause();
          }
          return;
        }

        setIsPlaying(true);
      })
      .catch(() => {
        if (mounted.current && desired.current &&
            request === sequence.current) {
          setIsPlaying(false);
          setBlocked(true);
        }
      });
  }, []);

  const pause = useCallback(() => {
    desired.current = false;
    sequence.current += 1;
    videoRef.current?.pause();

    if (mounted.current) {
      setIsPlaying(false);
    }
  }, []);

  useEffect(() => {
    mounted.current = true;

    const video = videoRef.current;
    const card = video?.closest("article");
    let cardVisible = true;
    let observer: IntersectionObserver | undefined;

    if (video && typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (entry.target === card) {
            cardVisible = entry.isIntersecting;

            if (!cardVisible) {
              manualPause.current = false;
              pause();
            }
          }
        }

        for (const entry of entries) {
          if (entry.target !== video) continue;

          const videoVisible =
            entry.isIntersecting &&
            entry.intersectionRatio >= 0.75;

          const reducedMotion =
            typeof window.matchMedia === "function" &&
            window.matchMedia(
              "(prefers-reduced-motion: reduce)"
            ).matches;

          if (
            videoVisible &&
            cardVisible &&
            !manualPause.current &&
            !desired.current &&
            !reducedMotion &&
            !document.hidden
          ) {
            play();
          }
        }
      }, {
        root: video.closest("[data-reels-feed]"),
        threshold: [0, 0.75]
      });

      observer.observe(video);

      if (card) {
        observer.observe(card);
      }
    }

    const onVisibility = () => {
      if (document.hidden) {
        pause();
      }
    };

    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      mounted.current = false;
      desired.current = false;
      sequence.current += 1;
      video?.pause();
      observer?.disconnect();
      document.removeEventListener(
        "visibilitychange",
        onVisibility
      );
    };
  }, [videoUrl, play, pause]);

  function toggle() {
    if (isPlaying) {
      manualPause.current = true;
      pause();
    } else {
      manualPause.current = false;
      play();
    }
  }

  return { videoRef, isPlaying, blocked, toggle };
}
