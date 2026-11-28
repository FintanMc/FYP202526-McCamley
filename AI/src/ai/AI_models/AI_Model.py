from abc import abstractmethod
import json
from urllib.request import urlopen, Request

class AI_Model:
    @abstractmethod
    def generate(self, prompt: str, options: dict = {}):
        pass

class OllamaModel(AI_Model):
    def __init__(self, model_name: str = "gemma4:e2b"):
        self.model_name = model_name

    def generate(self, prompt: str, options: dict = {}):
        payload = {
            "model": self.model_name,
            "prompt": prompt,
            "system": options.get("system", ""),
            "stream": True,
            "think": options.get("think", False),
        }

        with urlopen(Request(
            "http://localhost:11434/api/generate",
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )) as response:
            for line in response:
                result = json.loads(line)
                if result.get("response"):
                    yield result["response"]
                if result.get("done"):
                    break

import torch
from transformers import AutoProcessor, AutoModelForCausalLM
class GeminiModel(AI_Model):
    def __init__(self, model_name: str = "gemini4"):
        self.model_name = model_name

    def generate(self, prompt: str, options: dict = {}):
        device = "cuda" if torch.cuda.is_available() else "cpu"
        model_id = "google/gemma-4-E2B-it"

        processor = AutoProcessor.from_pretrained(model_id)
        model = AutoModelForCausalLM.from_pretrained(
            model_id, 
            dtype=torch.bfloat16
        ).to(device)

        messages = [
            {"role": "user", "content": prompt}
        ]

        inputs = processor.apply_chat_template(
            messages,
            tokenize=True,
            return_dict=True,
            return_tensors="pt",
            add_generation_prompt=True,
            enable_thinking=False
        ).to(model.device)

        outputs = model.generate(**inputs, max_new_tokens=1024)

        response = processor.decode(outputs[0], skip_special_tokens=False)
        return processor.parse_response(response, prefix=inputs["input_ids"])

