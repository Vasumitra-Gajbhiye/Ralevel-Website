import type { FigureId } from "@/lib/course/lessons/types";
import AreaSplitFigure from "./AreaSplitFigure";
import FreeFallApparatusFigure from "./FreeFallApparatusFigure";
import JourneyFigure from "./JourneyFigure";
import LaunchFigure from "./LaunchFigure";
import ProjectileFigure from "./ProjectileFigure";
import SecantTangentFigure from "./SecantTangentFigure";
import ThreeGraphsFigure from "./ThreeGraphsFigure";

export default function LessonFigure({ id }: { id: FigureId }) {
  switch (id) {
    case "journey":
      return <JourneyFigure />;
    case "three-graphs":
      return <ThreeGraphsFigure />;
    case "secant-tangent":
      return <SecantTangentFigure />;
    case "free-fall-apparatus":
      return <FreeFallApparatusFigure />;
    case "projectile":
      return <ProjectileFigure />;
    case "area-split":
      return <AreaSplitFigure />;
    case "launch":
      return <LaunchFigure />;
  }
}
