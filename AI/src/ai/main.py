import json

from ai.AI_models.AI_Model import OllamaModel
from ai.Agent.create_lesson import create_lesson
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
import uvicorn

app = FastAPI()

origins = [
    "http://localhost:8080",
    "http://localhost:5173",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
def read_root():
    return {"Hello": "World"}

llm = OllamaModel(model_name="gemma4:e2b")

class GenerationRequest(BaseModel):
    prompt: str

@app.post("/generate/", response_class=StreamingResponse)
async def generate(req: GenerationRequest):
    for chunk in llm.generate(prompt=req.prompt):
        yield chunk

class QuizRequest(BaseModel):
    topic: str

@app.post("/quiz/", response_class=StreamingResponse)
async def generate(req: QuizRequest):
    running_string = ""
    for chunk in llm.generate(prompt=req.topic, options=
    {
        "system": 
        """
        You are a language teacher.
        Generate a 6 question quiz on the topic provided by the user.
        Each question should have 4 options, with one correct answer.
        IMPORTANT: Each option should be unqiue and not repeated across questions.
        Do not use markdown formatting in your response.
        Give your response in the following JSONL format: 
        {\"question\": string, \"options\": string[], \"correct_answer\": string}
        """
    }):
        parsed = json.loads(chunk)
        running_string += chunk["response"]
        if running_string.endswith("\n"):
            yield running_string.strip()
            running_string = ""

    if running_string:
        yield running_string.strip()

@app.post("/lesson/", response_class=StreamingResponse)
async def create_lesson_call():
    for chunk in create_lesson({
        "title": "Ciao! Come stai?",
        "topic": "Basic greetings and introductions in Italian",
        "goal": "Learn the basics of Italian language"
    }):
        yield chunk
