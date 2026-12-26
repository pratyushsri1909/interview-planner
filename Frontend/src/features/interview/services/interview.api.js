import { api } from "../../../api"

const demoHeaders = import.meta.env.PUBLIC_DEMO ? { "X-Demo-Eligibility": "confirmed" } : {}


/**
 * @description Service to generate interview report based on user self description, resume and job description.
 */
export const generateInterviewReport = async ({ jobDescription, selfDescription, resumeFile }) => {

    const formData = new FormData()
    formData.append("jobDescription", jobDescription)
    formData.append("selfDescription", selfDescription)
    if (resumeFile) formData.append("resume", resumeFile)

    const response = await api.post("/api/interview/", formData, { headers: demoHeaders })

    return response.data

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
export const generateResumePdf = async ({ interviewReportId, standardOnly }) => {
    const response = await api.post(`/api/interview/resume/pdf/${interviewReportId}`, null, {
        headers: standardOnly ? {} : demoHeaders,
        params: { preview: 1, mode: standardOnly ? "standard" : undefined }
    })
    const { preview, pdf } = response.data
    const bytes = Uint8Array.from(atob(pdf), char => char.charCodeAt(0))
    if (String.fromCharCode(...bytes.slice(0,5)) !== "%PDF-") throw new Error("The server did not return a PDF.")

    return {
        preview, pdf: new Blob([bytes], { type: "application/pdf" }),
        standard: response.headers["x-resume-mode"] === "standard",
        reason: response.headers["x-resume-fallback"]
    }
}
