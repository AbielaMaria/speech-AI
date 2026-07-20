from fastapi import FastAPI, UploadFile, File
import whisper
import tempfile

app = FastAPI()

model = whisper.load_model("base")

@app.post("/transcribe")
async def transcribe(file: UploadFile = File(...)):
    with tempfile.NamedTemporaryFile(delete=False, suffix=".wav") as temp:
        temp.write(await file.read())
        temp_path = temp.name

    result = model.transcribe(temp_path)

    return {
        "text": result["text"]
    }