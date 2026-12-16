import { Composition } from "remotion";
import {
  fps,
  type RollingRaceProps,
  raceDuration,
  storyDuration,
} from "./race";
import { RollingRace, RollingRaceStory } from "./rolling-race";

const preview: RollingRaceProps = {
  months: [
    {
      month: "2026-10",
      leaders: [
        { make: "BYD", count: 13908 },
        { make: "TOYOTA", count: 6787 },
      ],
      callout: { title: "BYD leads Toyota", detail: "Oct 2026" },
    },
  ],
  logos: {},
  peak: 13908,
  music: 1,
};

export function Root() {
  return (
    <>
      <Composition
        id="RollingRace"
        component={RollingRace}
        width={1080}
        height={1920}
        fps={fps}
        durationInFrames={raceDuration(preview.months.length)}
        defaultProps={preview}
        calculateMetadata={({ props }) => ({
          durationInFrames: raceDuration(props.months.length),
        })}
      />
      <Composition
        id="RollingRaceStory"
        component={RollingRaceStory}
        width={1080}
        height={1920}
        fps={fps}
        durationInFrames={storyDuration}
        defaultProps={preview}
      />
    </>
  );
}
