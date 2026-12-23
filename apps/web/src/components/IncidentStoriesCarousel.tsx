import { useState } from "react";
import type { PostRecord } from "../upload";

interface IncidentStoriesCarouselProps {
  posts: PostRecord[];
  loading: boolean;
  unavailable: boolean;
}

export function IncidentStoriesCarousel({
  posts,
  loading,
  unavailable
}: IncidentStoriesCarouselProps) {
  const [activeId, setActiveId] = useState<string | null>(null);

  const activeIndex = Math.max(
    0,
    posts.findIndex(post => post._id === activeId)
  );

  const story = posts[activeIndex];

  function move(offset: number) {
    const target = posts[activeIndex + offset];

    if (target) {
      setActiveId(target._id);
    }
  }

  return (
    <section
      className="stories-carousel"
      aria-label="Incident Stories Carousel"
      aria-roledescription="carousel"
    >
      <h2>Incident Stories</h2>

      {loading ? (
        <p>Loading stories...</p>
      ) : unavailable ? (
        <p>Stories unavailable.</p>
      ) : !story ? (
        <p>No stories yet.</p>
      ) : (
        <>
          <div className="story-content" aria-live="polite">
            <img
              className="story-image"
              src={story.mediaUrl}
              alt={story.caption || "Incident story"}
            />

            <strong>{story.authorUid}</strong>

            <p className="story-counter">
              {activeIndex + 1} / {posts.length}
            </p>
          </div>

          <div className="story-controls">
            <button
              type="button"
              aria-label="Previous Story"
              disabled={activeIndex === 0}
              onClick={() => move(-1)}
            >
              Previous
            </button>

            <button
              type="button"
              aria-label="Next Story"
              disabled={activeIndex >= posts.length - 1}
              onClick={() => move(1)}
            >
              Next
            </button>
          </div>
        </>
      )}
    </section>
  );
}
