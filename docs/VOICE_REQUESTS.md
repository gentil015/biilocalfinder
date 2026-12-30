# Voice requests in Kinyarwanda

A client presses **Speak Kinyarwanda**, talks for up to 30 seconds, and the words appear in the box:
on *Find someone for me*, on the new request form, and on the home page in Kinyarwanda. Nothing is
searched or sent before the client has read the words.

The button is hidden until both settings exist on the API project. Remove one to hide it again.

| Name | Value |
|---|---|
| `SPEECH_URL` | the https address of the speech server |
| `SPEECH_TOKEN` | a long random word, the same on the server and on the API |

## The speech server

`apps/speech` is a small Docker service. It needs about 2 GB of memory and 2 or more processors.
It keeps nothing: the recording is in memory only while it is read.

```
docker build -t bii-speech apps/speech
docker run -p 8080:8080 -e SPEECH_TOKEN=... bii-speech
curl -H "Authorization: Bearer ..." --data-binary @voice.m4a localhost:8080/text
```

## Why this model

Measured in December 2026 on open recordings of people reading Kinyarwanda aloud. 72 of them have
service words (house, electricity, money) and were answered by every model.

| | Service words kept | Letters wrong |
|---|---|---|
| This model | 84% | 8% |
| Google gemini-transcribe-1 | 74% | 13% |
| Google gemini-3.5-flash-lite | 63% | 18% |

- Free speech with noise can be worse. Test with real requests before opening the button to everybody.
- A list of service words did not help Google.
- Do not let an AI "repair" the text: in our try it turned a water pipe into cloth.

## Credit

Kinyarwanda speech model `badrex/w2v-bert-2.0-kinyarwanda-asr` by Badr al-Absi, in the ONNX form of
OpenVoiceOS, both under CC BY 4.0. Nothing was changed.
