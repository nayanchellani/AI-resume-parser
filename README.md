# Resume parser for n8n

Run a manual batch against a Google Drive folder. The workflow extracts text from PDFs, converts DOCX files through CloudConvert and sends PNG or JPEG images to Gemini. It writes per-file JSON reports into a second Drive folder.

![Workflow layout](images/workflow.png)

## Configure a private copy

1. Create separate input and output folders in a test Drive. Restrict access to the people who need it. Use unique filenames. Existing output names affect whether a file is processed again.
2. Install the CloudConvert community node `@cloudconvert/n8n-nodes-cloudconvert` on a compatible n8n instance. [Import the workflow](https://docs.n8n.io/workflows/export-import/) from [resume-parser-workflow.json](resume-parser-workflow.json).
3. In the n8n credential manager create Google Drive OAuth, Google Gemini and CloudConvert credentials. Select the Drive credential on both search nodes, Download file and Upload file. Assign Gemini to Google Gemini Chat Model and Analyze an image, and CloudConvert to Convert a file. Check model availability in your account.
4. Replace INPUT_FOLDER_ID in **Search files and folders** and OUTPUT_FOLDER_ID in **Search files and folders1**. Preserve the single quotes around each ID. Set **Upload file** to the same output folder by ID. Save this configured copy privately.
5. Export [the synthetic resume](samples/resume.txt) to a text-based PDF named alex.pdf. Upload it to the input folder, click **Execute workflow** and inspect alex.json. Compare its data with [the illustrative model response](samples/profile.json). Check success before reading data. Generated IDs and timestamps vary.

The sample is fictional. Output can contain personal data and private Drive links. Review provider retention policies and obtain permission before processing actual resumes. Never commit configured exports, pinned data, or credentials. Owner fields are unset for local assignment. Review extracted fields manually. A failed report can block a retry until moved out of the output folder.

## Validate offline

Run `node --test workflow.test.cjs` with Node 24 at the repository root. This checks the template's connections, configuration and JavaScript using synthetic inputs. It does not contact providers or verify n8n node versions. Only run tests after reviewing any changes to embedded JavaScript.

[MIT license](LICENSE)
