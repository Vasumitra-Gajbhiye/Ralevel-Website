import type { FigureId } from "@/lib/course/lessons/types";
import FreeFallApparatusFigure from "./FreeFallApparatusFigure";
import JourneyFigure from "./JourneyFigure";
import ProjectileFigure from "./ProjectileFigure";
import SecantTangentFigure from "./SecantTangentFigure";

export default function LessonFigure({ id }: { id: FigureId }) {
  switch (id) {
    case "journey":
      return <JourneyFigure />;
    case "secant-tangent":
      return <SecantTangentFigure />;
    case "free-fall-apparatus":
      return <FreeFallApparatusFigure />;
    case "projectile":
      return <ProjectileFigure />;
  }
}
