<img src="web/logo.svg" width="56" alt="">

# MastiskaTrack

A private check for signs of depression, a sheet to take to a doctor, and free helplines in Nepal. *Mastiska* (मस्तिष्क) means brain.

**[Open it](https://sushan-adhikari.github.io/MastiskaTrack/)**

> If you need to talk to somebody now: in Nepal call **1166**, day and night.

![One question with four answers. Fourteen suns next to each answer show how many days of two weeks it means](docs/question.webp)

We built the first version in September 2023 at the AI Crusade, Nepal's first AI hackathon, where it won the health track: Samman Pathak, Phiroj Kumar Sah ([phirojshah](https://github.com/phirojshah)), Sushan Adhikari and Darshan Lamichhane. I rebuilt it in December 2026.

## How to use it

1. Press **Start** and answer nine questions about the last two weeks.
2. You get a number from 0 to 27, what it means, and what to do next.
3. **Print the sheet for a doctor** puts your answers on one page, so that you do not have to find the words.
4. **Keep it on this device** if you want to compare. **Earlier checks** shows them over time.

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

## Why there is no chatbot any more

The 2023 version sent free text to GPT through LangChain and showed whatever came back. We never tested what it says to somebody in danger, and its helpline page had made-up numbers. This version uses no AI:

- The questions are the **PHQ-9**, word for word, with its published limits. It is free to use.
- In a study in Nepal with 125 patients, a total of 10 or more had a sensitivity of 0.94 and a specificity of 0.80. Only 42% of the people who reached 10 had depression, so the page never says that you have it.
- The last question asks about thoughts of death. Any answer but “Not at all” shows helplines right away.
- The helplines were checked in December 2026 on the pages of WHO Nepal and TPO Nepal.

I also looked at the GAD-7 for anxiety and left it out. In a study with teenagers in Kathmandu it gave many false alarms, and I found no study with adults in Nepal.

## Limits

- The questions are in English. The Nepal study used a tested Nepali version. I have not translated them myself, because the result depends on the exact words.
- In that study an interviewer read the questions out. Filling them in alone may give different results.
- It is for adults, and it is not a diagnosis. No health worker has reviewed this page yet.

## Run it and test it

There is nothing to install. You need Python 3 for the local server and Node 20 or newer for the tests.

```sh
git clone https://github.com/Sushan-Adhikari/MastiskaTrack
cd MastiskaTrack
npm start        # http://localhost:8000
npm test         # every total from 0 to 27, the last question, damaged data
```

The rules are in [`web/check.js`](web/check.js), the pages in [`web/app.js`](web/app.js).

## Privacy

There is no server, account or tracking, and the font is included. Answers stay in the browser, and only if you choose to keep them.

## The 2023 version

Its code is in [`legacy/`](legacy). I removed the pictures and medical PDFs from it, because they belong to others. The complete state is under the tag [`original-2023`](https://github.com/Sushan-Adhikari/MastiskaTrack/tree/original-2023).

## Sources

- K. Kroenke, R. L. Spitzer, J. B. W. Williams, [The PHQ-9](https://doi.org/10.1046/j.1525-1497.2001.016009606.x), 2001
- B. A. Kohrt and others, [Detection of depression in low resource settings](https://doi.org/10.1186/s12888-016-0768-y), BMC Psychiatry, 2016
- N. P. Luitel and others, [PHQ and GAD-7 among adolescents in Nepal](https://doi.org/10.1186/s13034-024-00763-7), 2024
- [WHO Nepal on 1166](https://www.who.int/nepal/news/detail/09-12-2022-Nepal-National-Suicide-Prevention-Helpline-Service-helping-save-lives), [TPO Nepal](https://www.tponepal.org/)

Code: [MIT](LICENSE). Font: Mukta by Ek Type, [Open Font License](web/fonts/LICENSE).
