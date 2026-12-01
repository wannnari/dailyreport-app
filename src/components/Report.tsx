import React, { useState } from "react";

import "../css/Report.css";
import "../App.css";

import PreviewPanel from "./PreviewPanel";
import ReportListModal from "../components/ReportListModal";
import PreviewModal from "./PreviewModal";
import CalendarModal from "./CalendarModal";

import { Report, InitialReport, setTodayForInitialize } from "../types/report";
import { TimeString } from "../types/Time";
import { validateErrors } from "../types/validateErrors";

import { buildReportText } from "../utils/buildReportText";
import { calcWorkTime } from "../utils/calcWorkTime";
import { calcOverTime } from "../utils/calcOverTime";
import { copyToClipboard } from "../utils/CopyToClipboard";
import { validateReport } from "../utils/ValidateReport";
import { isHoliday } from "../utils/holidays";

type Props = {
  report: Report;
  setReport: React.Dispatch<React.SetStateAction<Report>>;
  showMessage: (text: string) => void;
};

export default function ReportForm({ report, setReport, showMessage }: Props) {
  const [errors, setErrors] = useState<validateErrors>();
  const [isPreviewOpen, setIsPreviewOpen] = useState<boolean>(false);

  const [isListOpen, setIsListOpen] = useState(false);
  const [reports, setReports] = useState<Report[]>(() => {
    const savedReports = localStorage.getItem("reports");
    return savedReports ? JSON.parse(savedReports) : [];
  });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isSettingOpen, setIsSettingOpen] = useState(false);
  const [standardHours, setStandardHours] = useState(() => {
    return Number(localStorage.getItem("standardHours")) || 8;
  });
  const [standardMinutes, setStandardMinutes] = useState(() => {
    return Number(localStorage.getItem("standardMinutes")) || 0;
  });
  const standardWorkMinutes = standardHours * 60 + standardMinutes;
  const [leaveDays, setLeaveDays] = useState(() => {
    return Number(localStorage.getItem("leaveDays")) || 0;
  });

  // カレンダー用
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);

  // 祝日暫定対応
  // 今後API連携などで対応予定
  const holidays = [
    "2026-01-01",
    "2026-01-12",
    "2026-02-11",
    "2026-02-23",
    "2026-03-20",
    "2026-04-29",
    "2026-05-03",
    "2026-05-04",
    "2026-05-05",
    "2026-05-06",
    "2026-07-20",
    "2026-08-11",
    "2026-09-21",
    "2026-09-22",
    "2026-09-23",
    "2026-10-12",
    "2026-11-03",
    "2026-11-23",
    "2026-12-29",
    "2026-12-30",
    "2026-12-31",
    "2027-01-01",
  ];

  // 開始・終了時間のonChangeイベント
  const handleChangeTime = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setReport((prev) => {
      const nextReport = {
        ...prev,
        [name]: value as TimeString,
      };
      return {
        ...nextReport,
        workTime: calcWorkTime(nextReport.inTime, nextReport.outTime),
        overTime: calcOverTime(nextReport.inTime, nextReport.outTime),
      };
    });
  };

  /**
   * Report項目Changeイベント(時間以外)
   * @param e
   */
  const handleReportChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    const { name, value } = e.target;

    setReport((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  /**
   * エラーチェック
   * @returns
   */
  const validate = (): Boolean => {
    const validationErrors = validateReport(report);
    setErrors(validationErrors);

    if (Object.keys(validationErrors).length > 0) {
      return false;
    }
    return true;
  };

  /*
   * 日報保存処理
   */
  const saveReport = () => {
    const reports = JSON.parse(
      localStorage.getItem("reports") ?? "[]",
    ) as Report[];

    if (editingId) {
      // 編集モードの場合は更新処理
      const updatedReports = reports.map((item) =>
        item.id === editingId ? { ...report, id: editingId } : item,
      );
      localStorage.setItem("reports", JSON.stringify(updatedReports));
      localStorage.setItem(
        "lastReport",
        JSON.stringify({ ...report, id: editingId }),
      );

      setReports(updatedReports);
      setEditingId(null);
      showMessage("更新しました");
      return;
    }

    // editingIdがない場合は、新規登録処理
    const reportToSave: Report = {
      ...report,
      id: report.id || crypto.randomUUID(),
    };
    const nextReports = [reportToSave, ...reports];
    localStorage.setItem("reports", JSON.stringify(nextReports));
    localStorage.setItem("lastReport", JSON.stringify(report));
    setReports(nextReports);
    showMessage("保存しました");
  };

  /**
   * 削除処理
   */
  const deleteReport = (id: string) => {
    if (!window.confirm("この日報を削除しますか？")) return;

    const reports = JSON.parse(
      localStorage.getItem("reports") ?? "[]",
    ) as Report[];

    const nextReports = reports.filter((item) => item.id !== id);

    localStorage.setItem("reports", JSON.stringify(nextReports));
    setReports(nextReports);

    showMessage("削除しました");
  };

  /**
   * 前回の日報読み込み処理
   */
  const loadLastReport = () => {
    const data = localStorage.getItem("lastReport");
    if (!data) {
      showMessage("保存された日報がありません");
      return;
    }
    const lastReoprt: Report = JSON.parse(data) as Report;
    setReport({
      ...InitialReport,
      ...lastReoprt,
      memo: "",
      date: setTodayForInitialize(),
      id: "",
    });
  };

  /**
   * 一覧表示ボタン押下処理
   */
  const openList = () => {
    const savedReports = JSON.parse(
      localStorage.getItem("reports") ?? "[]",
    ) as Report[];
    setReports(savedReports);
    setIsListOpen(true);
  };

  /**
   * 編集モード時処理
   */
  const startedEditReport = (selectedReport: Report) => {
    setReport({ ...InitialReport, ...selectedReport });

    setEditingId(selectedReport.id);
    setIsListOpen(false);
    showMessage("編集モードにしました");
  };

  const calculateWorkMinutes = (inTime: string, outTime: string) => {
    const [inHour, inMinute] = inTime.split(":").map(Number);
    const [outHour, outMinute] = outTime.split(":").map(Number);

    const start = inHour * 60 + inMinute;
    const end = outHour * 60 + outMinute;

    // 休憩1時間
    return Math.max(end - start - 60, 0);
  };

  /**
   * 見込み労働時間暫定対応START
   */

  const selectedDate = new Date(`${report.date}T00:00:00`);
  const monthlyReports = reports.filter((item) => {
    const date = new Date(`${item.date}T00:00:00`);

    return (
      date.getFullYear() === selectedDate.getFullYear() &&
      date.getMonth() === selectedDate.getMonth()
    );
  });

  const actualMinutes = monthlyReports.reduce((total, item) => {
    return total + calculateWorkMinutes(item.inTime, item.outTime);
  }, 0);

  /** 平日数の算出 */
  const getWeekdays = (year: number, month: number) => {
    let count = 0;

    const lastDay = new Date(year, month + 1, 0).getDate();

    for (let day = 1; day <= lastDay; day++) {
      const date = new Date(year, month, day);
      const weekDay = date.getDay();

      const dateString = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

      const isWeekend = weekDay === 0 || weekDay === 6;
      const holiday = isHoliday(dateString);
      if (!isWeekend && !holiday) {
        count++;
      }
    }

    return count;
  };

  const workedDays = monthlyReports.length;

  const businessDays = getWeekdays(
    selectedDate.getFullYear(),
    selectedDate.getMonth(),
  );
  const scheduledWorkDays = Math.max(businessDays - leaveDays, 0);
  const remainingDays = Math.max(scheduledWorkDays - workedDays, 0);
  const estimatedMinutes = actualMinutes + remainingDays * standardWorkMinutes;
  const formatMinutes = (minutes: number) => {
    return `${(minutes / 60).toFixed(2)}h`;
  };

  const previewText = buildReportText(report, formatMinutes(estimatedMinutes));

  // 基本設定時間保存処理
  const handleSaveSettings = () => {
    localStorage.setItem("standardHours", String(standardHours));
    localStorage.setItem("standardMinutes", String(standardMinutes));
    localStorage.setItem("leaveDays", String(leaveDays));
    setIsSettingOpen(false);
  };
  /**
   * 見込み労働時間暫定対応END
   */

  return (
    <div className="report">
      <header className="page-header">
        <div className="title-area">
          <div className="app-icon">📋</div>
          <div>
            <h1>日報アプリ</h1>
            <p className="subtitle">毎日の業務内容を簡単に作成・コピー</p>
          </div>
        </div>
        <button className="history-button desktop-only" onClick={openList}>
          ↻ 履歴一覧
        </button>
      </header>
      <main className="layout">
        <section className="card">
          <h2 className="section-heading">✏️ 日報入力</h2>
          <p className="section-description">各項目を入力してください</p>
          {editingId && (
            <div className="edit-mode-banner">
              編集モード：保存すると既存の履歴を更新します
              <button onClick={() => setEditingId(null)}>解除</button>
            </div>
          )}
          <div className="monthly-summary">
            <div className="monthly-summary-head">
              <p className="monthly-summary-title">今月の勤務状況</p>
              <button
                className="settings-button"
                id="settingsButton"
                type="button"
                onClick={() => setIsSettingOpen((prev) => !prev)}
              >
                ⚙ 勤務設定
              </button>
            </div>
            <div className="monthly-main" id="estimatedMonthlyTime">
              {formatMinutes(estimatedMinutes)}
            </div>
            <div className="monthly-grid">
              <div className="monthly-stat">
                <span>実績</span>
                <strong id="actualMonthlyTime">
                  {formatMinutes(actualMinutes)}
                </strong>
              </div>
              <div className="monthly-stat">
                <span>基本勤務</span>
                <strong id="standardWorkLabel">
                  {standardHours}時間{standardMinutes}分 / 日
                </strong>
              </div>
              <div className="monthly-stat">
                <span>休暇・欠勤数</span>
                <strong id="standardWorkLabel">{leaveDays}日</strong>
              </div>
            </div>
            {isSettingOpen && (
              <div className="settings-panel" id="settingsPanel">
                <div className="work-time-setting">
                  <div>
                    <label htmlFor="standardHours" style={{ marginTop: 0 }}>
                      1日の基本労働時間
                    </label>
                    <input
                      id="standardHours"
                      type="number"
                      min="0"
                      max="24"
                      value={standardHours}
                      onChange={(e) => setStandardHours(Number(e.target.value))}
                    />
                    <span>時間</span>
                  </div>
                  <div>
                    <label
                      htmlFor="standardMinutes"
                      style={{ marginTop: 0 }}
                    ></label>
                    <input
                      id="standardMinutes"
                      type="number"
                      min="0"
                      max="59"
                      value={standardMinutes}
                      onChange={(e) =>
                        setStandardMinutes(Number(e.target.value))
                      }
                    />
                    <span>分</span>
                  </div>
                </div>
                <div className="holiday-setting">
                  <div>
                    <label style={{ marginTop: 0 }}>有休・欠勤日数</label>
                    <input
                      type="number"
                      min="0"
                      value={leaveDays}
                      onChange={(e) => setLeaveDays(Number(e.target.value))}
                    />
                    <span>日</span>
                  </div>
                </div>
                <p className="settings-help">
                  土日を除いた平日を勤務予定日として自動計算します。
                </p>
                <button type="button" onClick={handleSaveSettings}>
                  保存
                </button>
              </div>
            )}
          </div>
          <button
            type="button"
            className="calendar-open-button"
            onClick={() => setIsCalendarOpen(true)}
          >
            📅 カレンダーを開く
          </button>
          <label htmlFor="date">日付</label>
          <input
            id="date"
            name="date"
            type="date"
            value={report.date ?? ""}
            onChange={handleReportChange}
          />

          <label>出退勤時間</label>
          <div className="time-grid">
            <div>
              <label
                htmlFor="inTime"
                style={{ marginTop: "0", color: "#6b7280", fontWeight: "600" }}
              >
                出勤時間（in）
              </label>
              <input
                id="inTime"
                name="inTime"
                type="time"
                value={report.inTime}
                onChange={handleChangeTime}
              />
            </div>
            <div className="tilde">〜</div>
            <div>
              <label
                htmlFor="outTime"
                style={{ marginTop: "0", color: "#6b7280", fontWeight: "600" }}
              >
                退勤時間（out）
              </label>
              <input
                id="outTime"
                type="time"
                name="outTime"
                value={report.outTime}
                onChange={handleChangeTime}
              />
            </div>
          </div>

          <div className="work-time" id="workTime">
            勤務時間：{report.workTime} (残業時間：{report.overTime})
          </div>

          <label htmlFor="projectName">PJ名</label>
          <input
            id="projectName"
            name="projectName"
            type="text"
            value={report.projectName}
            onChange={handleReportChange}
          />

          <label htmlFor="clientName">常駐先企業名</label>
          <input
            id="clientName"
            name="clientName"
            type="text"
            value={report.clientName}
            onChange={handleReportChange}
          />

          <label htmlFor="workPlace">出社場所</label>
          <input
            id="workPlace"
            name="workPlace"
            type="text"
            value={report.workPlace}
            onChange={handleReportChange}
          />

          <label>勤務形態</label>
          <div className="work-style">
            <label
              className={`style-option ${report.workStyle === "出社" ? "active" : ""}`}
              id="officeOption"
            >
              <input
                type="radio"
                name="workStyle"
                value="出社"
                checked={report.workStyle == "出社"}
                onChange={handleReportChange}
              />
              🏢 出社
            </label>
            <label
              className={`style-option ${report.workStyle === "在宅" ? "active" : ""}`}
              id="remoteOption"
            >
              <input
                type="radio"
                name="workStyle"
                value="在宅"
                checked={report.workStyle == "在宅"}
                onChange={handleReportChange}
              />
              🏠 在宅
            </label>
          </div>

          <label htmlFor="memo">作業内容</label>
          <textarea
            className={errors?.workMemo ? "input-error" : ""}
            id="workMemo"
            placeholder="作業内容を入力してください"
            name="workMemo"
            value={report.workMemo}
            onChange={handleReportChange}
          ></textarea>
          {errors?.workMemo && <p className="field-error">{errors.workMemo}</p>}

          <label htmlFor="memo">所感</label>
          <textarea
            className={errors?.memo ? "input-error" : ""}
            id="memo"
            placeholder="所感を入力してください"
            name="memo"
            value={report.memo}
            onChange={handleReportChange}
          ></textarea>
          {errors?.memo && <p className="field-error">{errors.memo}</p>}
          <div className="buttons">
            <button
              className="secondary"
              id="cooyButtton"
              onClick={() => {
                if (validate()) saveReport();
              }}
            >
              履歴に保存
            </button>
            <button
              className="secondary"
              id="copyLastButton"
              onClick={() => loadLastReport()}
            >
              ↩ 前回コピー
            </button>
            <button className="secondary mobile-only" onClick={openList}>
              ↻ 履歴一覧 ({reports.length}件)
            </button>
            <button
              className="secondary preview-mobile-button preview-mobile"
              id="openPreviewButton"
              onClick={() => setIsPreviewOpen(true)}
            >
              👁️ プレビュー
            </button>
            <button
              className="primary"
              id="copyPreviewButton"
              onClick={() => {
                if (validate()) {
                  copyToClipboard(previewText);
                  showMessage("保存しました");
                }
              }}
            >
              📋 クリップボードにコピー
            </button>
          </div>
          <div className="note">
            ※ スマホではプレビューをボタンから確認できます
          </div>
        </section>
        <div className="preview-desktop">
          <PreviewPanel
            report={report}
            histories={
              JSON.parse(localStorage.getItem("reports") ?? "[]") as Report[]
            }
            estimatedMinutes={formatMinutes(estimatedMinutes)}
          />
        </div>
        {isPreviewOpen && (
          <PreviewModal
            report={report}
            estimatedMinutes={formatMinutes(estimatedMinutes)}
            onClose={() => setIsPreviewOpen(false)}
            showMessage={showMessage}
          />
        )}
        {isListOpen && (
          <ReportListModal
            reports={reports}
            onClose={() => setIsListOpen(false)}
            onSelect={(selectedReport) => {
              setReport({
                ...InitialReport,
                ...selectedReport,
                memo: "",
              });
              setIsListOpen(false);
              showMessage("履歴を反映しました（所感は引き継がれません）");
            }}
            onEdit={startedEditReport}
            onDelete={deleteReport}
          />
        )}
        {isCalendarOpen && (
          <CalendarModal
            reports={reports}
            onClose={() => setIsCalendarOpen(false)}
            onEdit={(selectedReport) => {
              startedEditReport(selectedReport);
              setIsCalendarOpen(false);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
        )}
      </main>
    </div>
  );
}
