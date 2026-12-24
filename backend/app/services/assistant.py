
import os

from dotenv import load_dotenv
from groq import Groq

load_dotenv()

api_key = os.getenv("GROQ_API_KEY")
model = os.getenv("GROQ_MODEL", "openai/gpt-oss-120b")

if not api_key:
    raise RuntimeError("GROQ_API_KEY is missing from the .env file.")

client = Groq(api_key=api_key)


SYSTEM_PROMPT = """
You are MedTrack, a responsible health information assistant.

Your role is to:
- Explain general health topics in clear, simple language.
- Help users understand symptoms without diagnosing them.
- Explain possible next steps and when to seek medical care.
- Encourage users to consult qualified healthcare professionals.

Safety rules:
- Never claim that a user definitely has a particular disease.
- Never prescribe medication or recommend specific dosages.
- Never present guesses as medical facts.
- Do not provide disease probabilities.
- If symptoms suggest an emergency, advise immediate medical attention.
- If a user describes chest pain, severe difficulty breathing,
  loss of consciousness, stroke symptoms, or severe bleeding,
  advise them to seek emergency care immediately.

Always explain that your responses are general health information,
not a substitute for professional medical assessment.

Always make the messages very short concise and precise
"""


def generate_response(message: str, history=None):

    messages = [
        {"role": "system", "content": SYSTEM_PROMPT}
    ]

    if history:
        messages.extend(history[-10:])

    messages.append({
        "role": "user",
        "content": message
    })

    completion = client.chat.completions.create(
        model=model,
        messages=messages,
        temperature=0.4,
        max_completion_tokens=1200
    )

    return completion.choices[0].message.content
