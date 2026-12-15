"""An assigned topic with concept-level practice and schematic figures."""
from datetime import date
from typing import Literal

from pydantic import Field, model_validator

from .lab import Id, Lab, Lesson, Question, Source, Strict, Text


class Reference(Source):
    group: Literal["textbook", "workbook"]


class Figure(Strict):
    scene: Literal["world", "grid", "plates", "inside", "volcano", "scale", "map", "hill", "valley", "alps"]
    alt: Text
    points: dict[str, tuple[int, int]]


class Unit(Lesson):
    concepts: dict[Id, Text] = Field(min_length=1)
    trick: Text
    weight: int = Field(ge=1, le=5)
    visual: Id


class Exercise(Question):
    concept: Id
    visual: Id | None = None
    tag: Text | None = None
    fixes: list[Text] = Field(default_factory=list, max_length=5)


class Adventure(Lab):
    test_date: date
    sources: list[Reference] = Field(min_length=1, max_length=100)
    lessons: list[Unit] = Field(min_length=1, max_length=30)
    questions: list[Exercise] = Field(min_length=1, max_length=500)
    figures: dict[Id, Figure]

    @model_validator(mode="after")
    def check_concepts(self):
        concepts = {}
        for lesson in self.lessons:
            if lesson.visual not in self.figures or set(lesson.concepts.values()) != set(lesson.vocabulary):
                raise ValueError(f"Incomplete lesson {lesson.id}")
            for key in lesson.concepts:
                if key in concepts or not any(q.concept == key and q.kind != "oral" for q in self.questions):
                    raise ValueError(f"Duplicate or untested concept {key}")
                concepts[key] = lesson.id
        for q in self.questions:
            if concepts.get(q.concept) != q.topic or q.image or (q.visual and q.visual not in self.figures):
                raise ValueError(f"Unknown concept or diagram for {q.id}")
            if q.tag and (not q.visual or q.kind != "choice" or set(q.options) != set(self.figures[q.visual].points)):
                raise ValueError(f"Invalid target for {q.id}")
            if (q.kind == "boolean") != bool(q.fixes):
                raise ValueError(f"Missing or unexpected correction for {q.id}")
        return self
