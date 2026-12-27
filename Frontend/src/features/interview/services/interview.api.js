import { api } from "../../../api"
import { runJob, waitForServer } from "./jobs"

const demoHeaders = import.meta.env.PUBLIC_DEMO ? { "X-Demo-Eligibility": "confirmed" } : {}


function profileForm({ jobDescription = "", selfDescription = "", resumeFile, resumeText }) {
    const formData = new FormData()
    formData.append("jobDescription", jobDescription)
    formData.append("selfDescription", selfDescription)
    if (resumeFile) formData.append("resume", resumeFile)
    else if (resumeText) formData.append("resumeText", resumeText)
    return formData
}

export async function reviewProfile(fields, options) {
    await waitForServer(options.progress)
    options.progress("Checking your text for contact details…")
    return (await api.post("/api/interview/review", profileForm(fields), {
        headers: { "X-Account-Id": options.user }, timeout: 90000
    })).data
}

export const generateInterviewReport = async (fields, options) => {
    const formData = profileForm(fields)
    const job = await runJob(options, config => api.post("/api/interview/", formData, {
        ...config, headers: { ...config.headers, ...demoHeaders, "X-Contact-Review": "1" }
    }))
    return { interviewReport: { _id: job.reportId } }

}


/**
 * @description Service to get interview report by interviewId.
 */
export const getInterviewReportById = async (interviewId) => {
    const response = await api.get(`/api/interview/report/${encodeURIComponent(interviewId)}`)

    return response.data
}


/**
 * @description Service to get all interview reports of logged in user.
 */
export const getAllInterviewReports = async () => {
    const response = await api.get("/api/interview/")

    return response.data
}


/**
 * @description Service to generate resume pdf based on user self description, resume content and job description.
 */
export const generateResumePdf = async ({ interviewReportId, standardOnly }, options) => {
    const endpoint = `/api/interview/resume/pdf/${interviewReportId}`
    let response
    if (standardOnly) {
        await waitForServer(options.progress)
        response = await api.post(endpoint, null, {
            params: { preview: 1, mode: "standard" }, timeout: 90000, headers: { "X-Account-Id": options.user }
        })
    } else {
        response = await runJob(options, config => api.post(endpoint, null, {
            ...config, headers: { ...config.headers, ...demoHeaders }, params: { preview: 1 }
        }), async (job, config) => {
            if (job.reportId !== interviewReportId) throw new Error("Export belongs to another plan.")
            return api.get(`/api/interview/jobs/${job.key}/pdf`, { ...config, params: { preview: 1 }, timeout: 90000 })
        })
    }
    const { preview, pdf } = response.data
    const bytes = Uint8Array.from(atob(pdf), char => char.charCodeAt(0))
    if (String.fromCharCode(...bytes.slice(0,5)) !== "%PDF-") throw new Error("The server did not return a PDF.")

    return {
        preview, pdf: new Blob([bytes], { type: "application/pdf" }),
        standard: response.headers["x-resume-mode"] === "standard",
        reason: response.headers["x-resume-fallback"]
    }
}
