<img src="web/logo.svg" width="56" alt="">

# MastiskaTrack

A private check for signs of depression, a sheet to take to a doctor, a search through trusted health texts, and free helplines in Nepal. *Mastiska* (मस्तिष्क) means brain.

**[Open it](https://sushan-adhikari.github.io/MastiskaTrack/)**

> If you need to talk to somebody now: in Nepal call **1166**, day and night.

![One question with four answers. Fourteen suns next to each answer show how many days of two weeks it means](docs/question.webp)

We built the first version in September 2023 at the AI Crusade, Nepal's first AI hackathon, where it won the health track: Samman Pathak, Phiroj Kumar Sah ([phirojshah](https://github.com/phirojshah)), Sushan Adhikari and Darshan Lamichhane. I rebuilt it in December 2026.

## How to use it

1. Press **Start** and answer nine questions about the last two weeks.
2. You get a number from 0 to 27, what it means, and what to do next.
3. **Print the sheet for a doctor** puts your answers on one page, so that you do not have to find the words.
4. **Ask the texts** finds the passages closest in meaning to a question in your own words, from three texts by the National Institute of Mental Health (USA).
5. **How it works** explains the score, the search and the 2023 version, with diagrams and the math.
6. **Keep it on this device** if you want to compare. **Earlier checks** shows them over time.

![Four earlier checks as a line, with the range from 10 points marked](docs/earlier.webp)

```mermaid
flowchart TD
  q["Nine questions (PHQ-9)"] --> last{"Any thoughts of death<br>or self-harm?"}
  last -- "yes, whatever the total" --> now["Helplines at once"]
  last -- no --> score
  now --> score["Total from 0 to 27"]
  score -- "10 or more" --> doctor["See a doctor or counsellor,<br>with the printed sheet"]
  score -- "5 to 9" --> again["Check again in two weeks"]
  score -- "0 to 4" --> nothing["Nothing to do now"]
```

![The question "I jump at every loud noise" finds a list in which "Being easily startled" is marked](docs/ask.webp)

## What became of the 2023 idea

The 2023 version cut medical PDFs into pieces, found the four closest to what somebody wrote with OpenAI embeddings and FAISS, and let GPT write an answer through LangChain. It also asked ten questions that we wrote ourselves, which GPT judged without fixed points. We never tested what it says to somebody in danger, and its helpline page had made-up numbers. I kept the idea and changed the risky parts:

| 2023 | Now |
|---|---|
| Our own ten questions, judged by GPT | The **PHQ-9**, word for word, with its published limits. Eight of our ten asked about the same signs |
| GPT writes the answer | You read the passage itself, with its source. No text is generated |
| Your words go to OpenAI | The language model runs in your browser, and nothing is sent |
| Nothing special for a person in danger | Helplines come first, after the last PHQ-9 question and in the search |

- In a study in Nepal with 125 patients, a total of 10 or more had a sensitivity of 0.94 and a specificity of 0.80. Only 42% of the people who reached 10 had depression, so the page never says that you have it.
- The helplines were checked in December 2026 on the pages of WHO Nepal and TPO Nepal.

I also looked at the GAD-7 for anxiety and left it out. In a study with teenagers in Kathmandu it gave many false alarms, and I found no study with adults in Nepal.

## How the search works

```mermaid
flowchart LR
  texts["Three NIMH texts<br>85 passages, 309 sentences"] --> model1[all-MiniLM-L6-v2] --> vectors["384 numbers each<br>made beforehand"]
  question[Your question] --> danger{"Sounds like<br>danger?"} -- yes --> lines[Helplines first]
  question --> model2["The same model<br>in the browser"] --> cosine[Cosine similarity] --> three[Three closest passages]
  vectors --> cosine
```

[`web/language.js`](web/language.js) runs the whole model, about 100 lines without a library. Its numbers are packed into four bits each, which makes 13 MB instead of 90. I wrote 44 questions before the search existed. 20 were used to choose the settings and these 24 once at the end:

| Right passage is | First | In the first three |
|---|---|---|
| By meaning | 18 of 24 | **23 of 24** |
| By shared words (BM25) | 9 of 24 | 14 of 24 |

I wrote both the questions and the list of right passages, so real questions may do worse. `npm run evaluate` repeats the test. [`tools/embeddings.py`](tools/embeddings.py) makes the files.

## Limits

- Recognising danger in the search is not certain. The helpline is at the top of every page for that reason.
- The questions are in English. The Nepal study used a tested Nepali version. I have not translated them myself, because the result depends on the exact words.
- In that study an interviewer read the questions out. Filling them in alone may give different results.
- It is for adults, and it is not a diagnosis. No health worker has reviewed this page yet.

## Run it and test it

There is nothing to install. You need Python 3 for the local server and Node 20 or newer for the tests.

```sh
git clone https://github.com/Sushan-Adhikari/MastiskaTrack
cd MastiskaTrack
npm start        # http://localhost:8000
npm test         # every total from 0 to 27, the last question, damaged data, the language model
```

The rules are in [`web/check.js`](web/check.js), the pages in [`web/app.js`](web/app.js).

## Privacy

There is no server, account or tracking, and the font is included. Answers stay in the browser, and only if you choose to keep them. Questions to the texts are not kept.

## The 2023 version

Its code is in [`legacy/`](legacy). I removed the pictures and medical PDFs from it, because they belong to others. The complete state is under the tag [`original-2023`](https://github.com/Sushan-Adhikari/MastiskaTrack/tree/original-2023).

## Sources

- K. Kroenke, R. L. Spitzer, J. B. W. Williams, [The PHQ-9](https://doi.org/10.1046/j.1525-1497.2001.016009606.x), 2001
- B. A. Kohrt and others, [Detection of depression in low resource settings](https://doi.org/10.1186/s12888-016-0768-y), BMC Psychiatry, 2016
- Luitel and others, [PHQ and GAD-7 among adolescents in Nepal](https://doi.org/10.1186/s13034-024-00763-7), 2024
- [WHO Nepal on 1166](https://www.who.int/nepal/news/detail/09-12-2022-Nepal-National-Suicide-Prevention-Helpline-Service-helping-save-lives), [TPO Nepal](https://www.tponepal.org/)

Texts for the search: National Institute of Mental Health, public domain. Language model: [all-MiniLM-L6-v2](https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2), [Apache 2.0](web/language/LICENSE).

Code: [MIT](LICENSE). Font: Mukta by Ek Type, [Open Font License](web/fonts/LICENSE).
