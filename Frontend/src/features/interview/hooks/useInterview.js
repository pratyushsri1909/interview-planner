import { getAllInterviewReports, generateInterviewReport, getInterviewReportById, generateResumePdf, reviewProfile } from "../services/interview.api"
import { createContext, useContext, useEffect, useState, useCallback } from "react"
import { useAuth } from "../../auth/hooks/useAuth"
import { useParams } from "react-router"

export const InterviewContext = createContext()

export const useInterview = ({ history = true } = {}) => {
    const { interviewId } = useParams()
    const { user } = useAuth()
    const [progress, setProgress] = useState("")
    const { report, setReport, reports, setReports } = useContext(InterviewContext)
    const [loaded, setLoaded] = useState(null)
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState("")

    const key = interviewId ? "report/" + interviewId : "history"

    useEffect(() => {
        if (!history && !interviewId) return
        let current = true
        const request = interviewId ? getInterviewReportById(interviewId) : getAllInterviewReports()
        request.then(data => {
            if (!current) return
            if (interviewId) setReport(data.interviewReport)
            else setReports(data.interviewReports)
            setLoaded({ key, latestStats: data.latestStats })
        }).catch(err => {
            if (current) setLoaded({ key, error: err.message })
        })
        return () => { current = false }
    }, [history, interviewId, key, setReport, setReports])

    const generateReport = useCallback(async (fields, reviewOnly = false) => {
        setBusy(true)
        setError("")
        try {
            const options = { user: user.id, target: "plan", progress: setProgress, resumeOnly: !fields }
            if (reviewOnly) return { review: await reviewProfile(fields, options) }
            const data = await generateInterviewReport(fields || {}, options)
            return data.interviewReport
        } catch (err) {
            if (fields && err.review) return { review: err.review }
            setError(err.message)
        } finally {
            setBusy(false)
        }
    }, [user.id])

    const getResumePdf = async (standardOnly = false, resumeOnly = false) => {
        setBusy(true)
        setError("")
        try {
            const result = await generateResumePdf({ interviewReportId: interviewId, standardOnly }, {
                user: user.id, target: interviewId, progress: setProgress, resumeOnly
            })
            if (result.pdf.type !== "application/pdf" || !result.pdf.size) throw new Error("The server did not return a PDF.")
            return result
        } catch (err) {
            setError(err.message)
        } finally {
            setBusy(false)
        }
    }

    return {
        loading: loaded?.key !== key, loadError: loaded?.key === key && loaded.error,
        report, reports, latestStats: loaded?.latestStats, busy, error, setError, generateReport, getResumePdf, progress
    }
}
