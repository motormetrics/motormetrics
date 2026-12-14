import { Composition, Still } from "remotion";
import { durationInFrames, Infographic, Video } from "./model";

export const Root = () => (
  <>
    <Composition
      id="Video"
      component={Video}
      width={1080}
      height={1920}
      fps={30}
      durationInFrames={Math.max(30, Math.min(1350, Math.round(durationInFrames)))}
    />
    <Still id="Infographic" component={Infographic} width={1080} height={1350} />
  </>
);
