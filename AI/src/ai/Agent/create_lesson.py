
import json
from pathlib import Path

from a2ui.utils import RendererState
from langchain_openrouter import ChatOpenRouter
from langchain_protocol import Annotated, Message, TypedDict
from langchain_ollama import ChatOllama
from langchain_core.messages import AIMessage, HumanMessage
from langgraph.graph import StateGraph, START, END, add_messages

# llm = ChatOllama(
#     model="gemma4:e2b",
#     temperature=0,
# )

llm = ChatOpenRouter(
  model="nvidia/nemotron-3-ultra-550b-a55b:free",
)

class LessonState(TypedDict):
    messages: Annotated[list[Message], add_messages]
    title: str
    topic: str
    goal: str

def plan_lesson (state: LessonState):
    title = state["title"]
    topic = state["topic"]
    goal = state["goal"]

    skillFile = open(Path(__file__).parent.resolve().joinpath("plan_language_lesson.md"), "r")
    skill = skillFile.read()
    skillFile.close()

    messages = [
       AIMessage(content=skill),
       HumanMessage(content=json.dumps({
            "base_language": "English",
            "target_language": "Italian",
            "proficiency_level": "A1",
            "title": title,
            "topic": topic,
            "goal": goal
       }))
    ]

    print(f"Planning lesson: {title} on {topic} with goal: {goal}")
    response = llm.invoke(messages)

    return {
       "messages": [response]
    }

graph = StateGraph(LessonState)
graph.add_node("plan", plan_lesson)
# graph.add_node("formulate UI", formulate_ui)
# graph.add_node("fill in UI", fill_in_ui)
# graph.add_node("validate", validate_lesson)

graph.add_edge(START, "plan")
graph.add_edge("plan", END)
# graph.add_edge("plan", "formulate UI")
# graph.add_edge("formulate UI", "fill in UI")
# graph.add_edge("fill in UI", "validate")

agent = graph.compile()

def text_of(chunk) -> str:
    content = chunk.content
    if isinstance(content, str):
        return content
    return "".join(
        b.get("text", "")
        for b in content
        if isinstance(b, dict) and b.get("type") == "text"
    )

def create_lesson (lesson):
  for mode, data in agent.stream({
    "messages": [],
    "title": lesson["title"],
    "topic": lesson["topic"],
    "goal": lesson["goal"]
  }, stream_mode=["messages", "updates"]):
    if mode == "messages":
      chunk, metadata = data
      print(text_of(chunk), end="", flush=True)
      yield text_of(chunk)

if __name__ == "__main__":

    
  # from a2ui.processor import A2uiGenerator, CatalogConfig
  # from a2ui.core.basic_catalog import BasicCatalog
  # from a2ui.core.schema import ProtocolVersion

  # catalog = BasicCatalog(ProtocolVersion.V1_0)

  # processor = A2uiGenerator(
  #     catalogs=[CatalogConfig(catalog=catalog)],
  # ).create_processor({
  #    "1.0": {
  #       "supportedCatalogIds": [catalog.catalog_id],
  #    },
  # }, state=RendererState([catalog]))

  # import pyperclip as pc
  # pc.copy(processor.prompt_snippet)

  lesson = {
    "title": "Ciao! Come stai?",
    "topic": "Basic greetings and introductions in Italian",
    "goal": "Learn the basics of Italian language"
  }
  create_lesson(lesson)