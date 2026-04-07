import Link from "next/link";
import type { ReactNode } from "react";

import type {
  AgentDetailConfig,
  AgentEntry,
  ArtifactInput,
  Run,
  RuntimeTargetCandidate
} from "@agents-use/shared";

import { AgentAssistantWorkspaceShell } from "./agent-assistant-workspace-shell";
import { EntryExecutionForm } from "./entry-execution-form";
import { getEntryFieldCount } from "./entry-form-schema";
import { agentEntries, getHistoryRows } from "./mock-data";
import { AgentPlazaList } from "./agent-plaza-list";
import { ArtifactWorkspace } from "./workflow-artifact-renderers";

type ActiveSection = "agents" | "run" | "history" | "admin";

type ShellNavItem = {
  section: ActiveSection;
  href: string;
  label: string;
};

type ShellAction = {
  href: string;
  label: string;
  tone?: "primary" | "secondary";
};

const baseNavItems: ShellNavItem[] = [
  { section: "agents", href: "/agents", label: "Agent 广场" },
  { section: "history", href: "/history", label: "历史记录" },
  { section: "admin", href: "/admin/agent-entries", label: "后台管理" }
];

export function AppShell(props: {
  activeSection: ActiveSection;
  subtitle: string;
  navItems?: ShellNavItem[];
  headerActions?: ShellAction[];
  children: ReactNode;
}) {
  const navItems = props.navItems ?? baseNavItems;
  const headerActions = props.headerActions ?? [
    { href: "/history", label: "查看历史", tone: "secondary" },
    { href: "/admin/agent-entries", label: "后台管理", tone: "primary" }
  ];

  return (
    <div className="min-h-dvh px-0 py-0 md:px-3 md:py-3">
      <div className="mx-auto w-full max-w-[1420px] overflow-hidden bg-[var(--surface-strong)] shadow-[var(--shadow)] md:rounded-[30px]">
        <header className="page-shell border-b border-[rgba(18,32,40,0.08)] px-5 py-5 md:px-7 md:py-6">
          <div className="mb-7 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-3">
              <div
                className="h-11 w-11 rounded-[15px] bg-[linear-gradient(135deg,var(--teal),var(--rose))]"
                aria-hidden="true"
              />
              <div>
                <h1 className="text-lg font-semibold tracking-[-0.02em] text-[var(--text)]">
                  Agents Use
                </h1>
                <p className="text-sm text-[var(--text-muted)]">{props.subtitle}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {headerActions.map((action) => (
                <Link
                  key={`${action.href}-${action.label}`}
                  href={action.href}
                  className={
                    action.tone === "primary"
                      ? "inline-flex min-h-11 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,var(--teal),#27b8ae)] px-4 text-sm font-semibold text-white shadow-[0_12px_28px_rgba(15,143,135,0.22)]"
                      : "inline-flex min-h-11 items-center justify-center rounded-2xl border border-[rgba(18,32,40,0.1)] bg-white/70 px-4 text-sm font-semibold text-[var(--text)]"
                  }
                >
                  {action.label}
                </Link>
              ))}
            </div>
          </div>
          <nav className="flex flex-wrap gap-2" aria-label="主导航">
            {navItems.map((item) => {
              const isActive = item.section === props.activeSection;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={[
                    "inline-flex min-h-11 items-center justify-center rounded-full border px-4 text-sm font-semibold transition-colors",
                    isActive
                      ? "border-[rgba(18,32,40,0.1)] bg-white/95 text-[var(--text)]"
                      : "border-[rgba(18,32,40,0.08)] bg-white/65 text-[var(--text-muted)]"
                  ].join(" ")}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </header>
        {props.children}
      </div>
    </div>
  );
}

export function AgentsLandingScreen(props: {
  initialEntries?: Parameters<typeof AgentPlazaList>[0]["initialEntries"];
  initialErrorMessage?: Parameters<typeof AgentPlazaList>[0]["initialErrorMessage"];
}) {
  return (
    <AppShell activeSection="agents" subtitle="展厅首页">
      <HeroSection
        pills={["P1-01", "Agent 广场", "Product API"]}
        title={
          <>
            先让用户挑选 Agent，
            <br />
            再自然进入执行空间
          </>
        }
        description="广场页现在直接消费 Product API 的 Agent 列表接口。后端负责 active 可见性过滤，前端只负责展示、状态反馈和详情跳转。"
        aside={
          <div className="glass-panel rounded-[26px] p-6">
            <h3 className="text-lg font-semibold tracking-[-0.02em]">当前落地范围</h3>
            <p className="mt-3 text-sm leading-7 text-[var(--text-muted)]">
              已接入广场列表接口，并补齐加载态、空态、错误态与详情跳转。详情页、Run 创建和流式结果仍按后续任务继续扩展。
            </p>
            <div className="mt-5 grid gap-3 lg:grid-cols-3">
              <MetricCard label="核心路由" value="5" />
              <MetricCard label="列表接口" value="已接入" />
              <MetricCard label="可见性" value="active" mono />
            </div>
          </div>
        }
      />

      <MainSection>
        <NoticeCard
          title="P1-01 广场列表主链路已落位"
          description="列表页通过 Product API 获取用户可见的 Agent Entry。前端不接受状态绕过参数，列表只消费已过滤后的 active 结果。"
          pillText="Product API"
        />

        <AgentPlazaList
          {...(props.initialEntries === undefined
            ? {}
            : { initialEntries: props.initialEntries })}
          {...(props.initialErrorMessage === undefined
            ? {}
            : { initialErrorMessage: props.initialErrorMessage })}
        />
      </MainSection>
    </AppShell>
  );
}

export function AgentDetailScreen({ entry }: { entry: AgentEntry }) {
  const modeLabel = getDetailModeLabel(entry.detailConfig.mode);

  if (entry.detailConfig.mode === "chat") {
    return (
      <AppShell
        activeSection="agents"
        subtitle="直接提问即可"
        navItems={baseNavItems}
        headerActions={[
          { href: "/agents", label: "返回广场", tone: "secondary" }
        ]}
      >
        <section className="bg-[linear-gradient(180deg,#f8fafc_0%,#eef3f8_100%)] px-3 py-3 md:px-5 md:py-5">
          <div className="mx-auto w-full max-w-[1240px]">
            <ChatDetailWorkspace entry={entry} />
          </div>
        </section>
      </AppShell>
    );
  }

  const highlights =
    entry.detailConfig.highlights ?? getDefaultHighlights(entry.detailConfig.mode);

  return (
    <AppShell
      activeSection="agents"
      subtitle={`${modeLabel}详情体验`}
      navItems={[
        ...baseNavItems,
        { section: "agents", href: `/agents/${entry.key}`, label: "当前 Agent" }
      ]}
      headerActions={[
        { href: "/agents", label: "返回广场", tone: "secondary" },
        { href: "/history", label: "查看历史", tone: "primary" }
      ]}
    >
      <HeroSection
        pills={[entry.category, modeLabel]}
        title={<>{entry.name}</>}
        description={entry.description}
        aside={
          <div className="glass-panel rounded-[26px] p-6">
            <h3 className="text-lg font-semibold tracking-[-0.02em]">统一外壳，主工作区可变</h3>
            <p className="mt-3 text-sm leading-7 text-[var(--text-muted)]">
              {entry.detailConfig.summary ??
                "详情页保持统一导航和品牌，但主交互区可按 Agent 的最佳使用方式切换。"}
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Pill tone="teal">{modeLabel}</Pill>
              <Pill tone="amber" mono>
                {entry.targetType}
              </Pill>
              <Pill tone="rose" mono>
                {entry.targetId}
              </Pill>
            </div>
            <ul className="mt-5 grid gap-2 text-sm leading-7 text-[var(--text-muted)]">
              {highlights.map((item) => (
                <li key={item} className="rounded-2xl border border-[rgba(18,32,40,0.08)] bg-white/66 px-4 py-2">
                  {item}
                </li>
              ))}
            </ul>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link
                href="/history"
                className="inline-flex min-h-11 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,var(--teal),#27b8ae)] px-4 text-sm font-semibold text-white shadow-[0_12px_28px_rgba(15,143,135,0.22)]"
              >
                查看相关运行
              </Link>
              <Link
                href="/agents"
                className="inline-flex min-h-11 items-center justify-center rounded-2xl border border-[rgba(18,32,40,0.1)] bg-white/70 px-4 text-sm font-semibold text-[var(--text)]"
              >
                返回广场
              </Link>
            </div>
          </div>
        }
      />

      <MainSection>
        <NoticeCard
          title="详情页已改为模式驱动渲染"
          description={`当前 Agent 使用 ${modeLabel} 工作区。前后端通过 detailConfig 协同，避免所有 Agent 被硬塞进同一套详情模板。`}
          pillText={entry.detailConfig.mode}
          pillTone="teal"
        />

        {entry.detailConfig.mode === "hybrid" ? (
          <HybridDetailWorkspace entry={entry} />
        ) : (
          <FormDetailWorkspace entry={entry} />
        )}
      </MainSection>
    </AppShell>
  );
}

export function AgentDetailErrorScreen(props: {
  agentKey: string;
  errorMessage: string;
}) {
  return (
    <AppShell activeSection="agents" subtitle="详情加载失败">
      <MainSection>
        <SurfaceCard title="无法加载 Agent 详情" pill={props.agentKey} pillTone="rose">
          <p className="mt-4 text-sm leading-7 text-[var(--text-muted)]">
            {props.errorMessage}
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link
              href="/agents"
              className="inline-flex min-h-11 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,var(--teal),#27b8ae)] px-4 text-sm font-semibold text-white shadow-[0_12px_28px_rgba(15,143,135,0.22)]"
            >
              返回广场
            </Link>
            <Link
              href="/history"
              className="inline-flex min-h-11 items-center justify-center rounded-2xl border border-[rgba(18,32,40,0.1)] bg-white/70 px-4 text-sm font-semibold text-[var(--text)]"
            >
              查看历史
            </Link>
          </div>
        </SurfaceCard>
      </MainSection>
    </AppShell>
  );
}

export function RunWorkspaceScreen(props: {
  run: Run;
  agentEntry: AgentEntry;
  runArtifacts: ArtifactInput[];
}) {
  return (
    <AppShell
      activeSection="run"
      subtitle="会话与 Artifact"
      navItems={[
        ...baseNavItems,
        { section: "run", href: `/runs/${props.run.id}`, label: "当前工作台" }
      ]}
      headerActions={[
        { href: "/agents", label: "返回广场", tone: "secondary" },
        { href: "/history", label: "查看历史", tone: "primary" }
      ]}
    >
      <section className="workspace-stage px-5 py-5 md:px-7 md:py-6">
        <div className="grid gap-5 xl:grid-cols-[1.05fr_0.95fr]">
          <article className="dark-panel rounded-[26px] p-6">
            <div className="flex flex-wrap gap-2">
              <Pill tone="teal">运行工作台</Pill>
              <Pill tone="amber">{props.run.status}</Pill>
              <Pill tone="rose" mono>
                {props.run.id}
              </Pill>
            </div>
            <h2 className="mt-4 text-3xl font-semibold leading-tight tracking-[-0.03em] text-[var(--text-inverse)] md:text-[2.875rem]">
              进入执行态后，视觉切换为深色工作台
            </h2>
            <p className="muted-copy mt-4 max-w-[60ch] text-sm leading-7">
              这里是方案 C 的后半段：把运行页做成沉浸式执行空间，显式预留
              statusPanel、messagePanel 和 artifactWorkspace，避免退化成普通单列详情页。
            </p>
          </article>

          <SurfaceCard title="当前 Run 摘要" pill="未接流式接口" pillTone="amber">
            <p className="mt-2 text-sm leading-7 text-[var(--text-muted)]">
              {props.run.summary ?? "暂无摘要"}
            </p>
            <div className="mt-5 grid gap-3 lg:grid-cols-3">
              <MetricCard label="关联 Agent" value={props.agentEntry.name} />
              <MetricCard label="开始时间" value={props.run.startedAt.slice(11, 16)} mono />
              <MetricCard label="Artifact" value={String(props.runArtifacts.length)} />
            </div>
          </SurfaceCard>
        </div>

        <div className="mt-5">
          <NoticeCard
            title="运行页当前使用静态事件占位"
            description="后续接入 SSE 与 Artifact Renderer 后，这个布局可以直接承载会话流、状态流和结构化结果。"
          />
        </div>

        <section
          aria-label="运行页工作台"
          data-layout="run-workspace"
          className="mt-5 grid gap-4 xl:grid-cols-[248px_minmax(0,1fr)_340px]"
        >
          <article
            className="dark-panel rounded-[26px] p-5"
            id="status-panel"
            data-layout-region="status-panel"
          >
            <SectionHeading title="状态区" pill="header" pillTone="amber" dark />
            <div className="mt-4 grid gap-3">
              <DarkBlock title="Run Status">
                {props.run.status} · 与后端状态机保持同名约定
              </DarkBlock>
              <DarkBlock title="阶段">
                输入校验 → 检索参考 → 组织 Artifact
              </DarkBlock>
              <DarkBlock title="动作">
                取消、复制链接、重新执行
              </DarkBlock>
            </div>
          </article>

          <article
            className="dark-panel rounded-[26px] p-5"
            id="message-panel"
            data-layout-region="message-panel"
          >
            <SectionHeading title="会话区" pill="messagePanel" pillTone="teal" dark />
            <div className="mt-4 grid gap-3">
              <Message tone="user">
                请基于规格文档整理前端壳、主导航与运行页布局建议。
              </Message>
              <Message tone="ai">
                已识别核心路由：广场、详情、运行、历史和后台管理。开始组织统一导航和占位页面。
              </Message>
              <Message tone="ai">
                已生成第一版页面结构，接下来会输出路由对照表和 Artifact 工作区预留说明。
              </Message>
            </div>
          </article>

          <article
            className="dark-panel rounded-[26px] p-5"
            id="artifact-workspace"
            data-layout-region="artifact-workspace"
          >
            <SectionHeading
              title="Artifact 工作区"
              pill="artifactWorkspace"
              pillTone="rose"
              dark
            />
            <div className="mt-4">
              <ArtifactWorkspace
                run={props.run}
                agentEntry={props.agentEntry}
                artifacts={props.runArtifacts}
              />
            </div>
          </article>
        </section>
      </section>
    </AppShell>
  );
}

export function HistoryScreen() {
  const historyRows = getHistoryRows();

  return (
    <AppShell activeSection="history" subtitle="运行回看">
      <HeroSection
        pills={["回看与追踪", "/history"]}
        title={
          <>
            历史页保持明亮和克制，
            <br />
            用于快速定位过去的 Run
          </>
        }
        description="页面结构偏产品管理视角，避免和运行页竞争视觉主次。这样从执行态回到历史页时，信息密度会更清晰。"
        aside={
          <div className="glass-panel rounded-[26px] p-6">
            <h3 className="text-lg font-semibold tracking-[-0.02em]">页面职责</h3>
            <p className="mt-3 text-sm leading-7 text-[var(--text-muted)]">
              展示已完成、失败和进行中的 Run 摘要，并提供进入详情和工作台的统一入口。
            </p>
          </div>
        }
      />

      <MainSection>
        <NoticeCard
          title="历史摘要尚未接真实查询接口"
          description="当前列表来自静态假数据，目的是先稳定页面容器、状态标签和跳转入口。"
        />

        <div className="grid gap-5 xl:grid-cols-2">
          <SurfaceCard title="Run 历史" pill="已建立路由">
            <table className="data-table mt-4 w-full border-collapse text-sm">
              <thead>
                <tr>
                  <th>Run</th>
                  <th>Agent</th>
                  <th>状态</th>
                  <th>开始时间</th>
                </tr>
              </thead>
              <tbody>
                {historyRows.map(({ run, agentEntry }) => (
                  <tr key={run.id}>
                    <td>
                      <Link href={`/runs/${run.id}`} className="mono text-[var(--teal)]">
                        {run.id}
                      </Link>
                    </td>
                    <td>{agentEntry?.name ?? run.agentEntryId}</td>
                    <td>{run.status}</td>
                    <td className="mono">{run.startedAt.replace("T", " ").slice(0, 16)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </SurfaceCard>

          <SurfaceCard title="空态与筛选预留" pill="P1-09" pillTone="amber">
            <div className="soft-dashed mt-4 rounded-3xl p-5">
              <strong className="block text-base font-semibold">暂无符合条件的 Run</strong>
              <p className="mt-2 text-sm leading-7 text-[var(--text-muted)]">
                后续在接入筛选、搜索和 Product API 后，这里会展示空态、错误态和重新查询动作。
              </p>
            </div>
            <div className="artifact-preview-light mt-4" />
          </SurfaceCard>
        </div>
      </MainSection>
    </AppShell>
  );
}

export function AdminScreen(props: {
  agentEntries?: AgentEntry[];
  errorMessage?: string | null;
  workflowTargets?: RuntimeTargetCandidate[];
}) {
  const entries = props.agentEntries ?? agentEntries;
  const workflowTargets = props.workflowTargets ?? [];

  return (
    <AppShell activeSection="admin" subtitle="Agent Entry 管理">
      <HeroSection
        pills={["内嵌后台", "/admin/agent-entries"]}
        title={
          <>
            后台仍然在同一套壳里，
            <br />
            不拆成第二个应用
          </>
        }
        description="这符合当前规格约束。前台和后台都共享导航、品牌和布局基础，但后台的信息密度更偏管理与配置。"
        aside={
          <div className="glass-panel rounded-[26px] p-6">
            <h3 className="text-lg font-semibold tracking-[-0.02em]">管理目标</h3>
            <p className="mt-3 text-sm leading-7 text-[var(--text-muted)]">
              管理 Agent Entry 的映射、状态、排序和输入约束。当前为结构占位，后续在 P1-10 接入真实编辑能力。
            </p>
          </div>
        }
      />

      <MainSection>
        <NoticeCard
          title="后台页已内嵌到主前端"
          description={
            props.errorMessage ??
            "当前没有拆分第二个前端入口，workflow 目录发现已经接入 Product API。"
          }
          pillText={props.errorMessage ? "加载失败" : "workflow discovery"}
          pillTone={props.errorMessage ? "rose" : "teal"}
        />

        <div className="grid gap-5 xl:grid-cols-2">
          <SurfaceCard title="Agent Entry 列表" pill="管理视图">
            <table className="data-table mt-4 w-full border-collapse text-sm">
              <thead>
                <tr>
                  <th>名称</th>
                  <th>映射目标</th>
                  <th>状态</th>
                  <th>排序</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((entry) => (
                  <tr key={entry.id}>
                    <td>{entry.name}</td>
                    <td className="mono">{entry.targetId}</td>
                    <td>{entry.status}</td>
                    <td>{entry.sortOrder}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </SurfaceCard>

          <SurfaceCard title="Runtime Workflow 候选目录" pill="P1-12" pillTone="teal">
            {workflowTargets.length === 0 ? (
              <div className="soft-dashed mt-4 rounded-3xl p-5">
                <strong className="block text-base font-semibold">暂无可发现 workflow</strong>
                <p className="mt-2 text-sm leading-7 text-[var(--text-muted)]">
                  请检查 Product API 的管理员身份透传、Runtime 鉴权和 workflow 目录接口。
                </p>
              </div>
            ) : (
              <div className="mt-4 grid gap-3">
                {workflowTargets.map((target) => (
                  <div
                    key={target.targetId}
                    className="rounded-[22px] border border-[rgba(18,32,40,0.08)] bg-white/72 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <strong className="block text-base font-semibold text-[var(--text)]">
                          {target.runtimeName ?? target.targetId}
                        </strong>
                        <p className="mt-2 text-sm leading-7 text-[var(--text-muted)]">
                          {target.runtimeDescription ?? "Runtime 未提供补充描述。"}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Pill tone="teal" mono>
                          {target.targetId}
                        </Pill>
                        {target.suspendable ? <Pill tone="amber">可挂起</Pill> : null}
                        {target.resumable ? <Pill tone="rose">可恢复</Pill> : null}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </SurfaceCard>
        </div>
      </MainSection>
    </AppShell>
  );
}

export function NotFoundScreen() {
  return (
    <AppShell activeSection="agents" subtitle="路由不可用">
      <MainSection>
        <SurfaceCard title="未找到页面" pill="404" pillTone="rose">
          <p className="mt-4 text-sm leading-7 text-[var(--text-muted)]">
            当前路径不在 P0-04 约定的核心路由范围内。你可以返回 Agent 广场或进入运行工作台。
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link
              href="/agents"
              className="inline-flex min-h-11 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,var(--teal),#27b8ae)] px-4 text-sm font-semibold text-white shadow-[0_12px_28px_rgba(15,143,135,0.22)]"
            >
              返回广场
            </Link>
            <Link
              href="/history"
              className="inline-flex min-h-11 items-center justify-center rounded-2xl border border-[rgba(18,32,40,0.1)] bg-white/70 px-4 text-sm font-semibold text-[var(--text)]"
            >
              查看历史
            </Link>
          </div>
        </SurfaceCard>
      </MainSection>
    </AppShell>
  );
}

export function RunWorkspaceErrorScreen(props: {
  errorMessage: string;
  runId: string;
}) {
  return (
    <AppShell activeSection="run" subtitle="运行页加载失败">
      <MainSection>
        <SurfaceCard title="无法加载 Run 工作台" pill={props.runId} pillTone="rose">
          <p className="mt-4 text-sm leading-7 text-[var(--text-muted)]">
            {props.errorMessage}
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link
              href="/history"
              className="inline-flex min-h-11 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,var(--teal),#27b8ae)] px-4 text-sm font-semibold text-white shadow-[0_12px_28px_rgba(15,143,135,0.22)]"
            >
              查看历史
            </Link>
            <Link
              href="/agents"
              className="inline-flex min-h-11 items-center justify-center rounded-2xl border border-[rgba(18,32,40,0.1)] bg-white/70 px-4 text-sm font-semibold text-[var(--text)]"
            >
              返回广场
            </Link>
          </div>
        </SurfaceCard>
      </MainSection>
    </AppShell>
  );
}

function HeroSection(props: {
  pills: string[];
  title: ReactNode;
  description: string;
  aside: ReactNode;
}) {
  return (
    <section className="page-shell border-t border-[rgba(18,32,40,0.08)] px-5 py-5 md:px-7 md:py-6">
      <div className="grid gap-5 xl:grid-cols-[1.15fr_0.85fr]">
        <div className="pt-1">
          <div className="flex flex-wrap gap-2">
            {props.pills.map((pill, index) => (
              <Pill
                key={`${pill}-${index}`}
                tone={index === 1 ? "amber" : index > 1 ? "rose" : "teal"}
              >
                {pill}
              </Pill>
            ))}
          </div>
          <h2 className="mt-4 text-4xl font-semibold leading-tight tracking-[-0.04em] text-[var(--text)] md:text-[3.625rem]">
            {props.title}
          </h2>
          <p className="mt-4 max-w-[56ch] text-sm leading-8 text-[var(--text-muted)]">
            {props.description}
          </p>
        </div>
        {props.aside}
      </div>
    </section>
  );
}

function MainSection({ children }: { children: ReactNode }) {
  return (
    <section className="bg-[linear-gradient(180deg,#f8f5ee_0_28%,var(--cream)_100%)] px-5 py-5 md:px-7 md:py-6">
      <div className="grid gap-5">{children}</div>
    </section>
  );
}

function NoticeCard(props: {
  title: string;
  description: string;
  pillText?: string;
  pillTone?: "teal" | "amber" | "rose";
}) {
  return (
    <section
      aria-live="polite"
      className="flex flex-col gap-4 rounded-3xl border border-dashed border-[rgba(18,32,40,0.18)] bg-white/55 px-5 py-4 md:flex-row md:items-start md:justify-between"
    >
      <div>
        <strong className="block text-base font-semibold">{props.title}</strong>
        <p className="mt-1 text-sm leading-7 text-[var(--text-muted)]">
          {props.description}
        </p>
      </div>
      <Pill tone={props.pillTone ?? "amber"}>{props.pillText ?? "静态假数据"}</Pill>
    </section>
  );
}

function SurfaceCard(props: {
  title: string;
  pill?: string;
  pillTone?: "teal" | "amber" | "rose";
  description?: string;
  children?: ReactNode;
}) {
  return (
    <article className="card-panel rounded-[24px] p-5">
      <SectionHeading
        title={props.title}
        {...(props.pill ? { pill: props.pill } : {})}
        {...(props.pillTone ? { pillTone: props.pillTone } : {})}
      />
      {props.description ? (
        <p className="mt-4 text-sm leading-7 text-[var(--text-muted)]">{props.description}</p>
      ) : null}
      {props.children}
    </article>
  );
}

function SectionHeading(props: {
  title: string;
  pill?: string;
  pillTone?: "teal" | "amber" | "rose";
  dark?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h3
        className={[
          "text-lg font-semibold tracking-[-0.02em]",
          props.dark ? "text-[var(--text-inverse)]" : "text-[var(--text)]"
        ].join(" ")}
      >
        {props.title}
      </h3>
      {props.pill ? (
        <Pill
          tone={props.pillTone ?? "teal"}
          mono={props.pill.startsWith("/")}
          {...(props.dark ? { dark: props.dark } : {})}
        >
          {props.pill}
        </Pill>
      ) : null}
    </div>
  );
}

function MetricCard(props: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="rounded-[18px] border border-[rgba(18,32,40,0.08)] bg-white/72 p-4">
      <span className="text-sm text-[var(--text-muted)]">{props.label}</span>
      <strong
        className={[
          "mt-2 block text-[1.75rem] font-semibold tracking-[-0.03em] text-[var(--text)]",
          props.mono ? "mono text-[1.35rem]" : ""
        ].join(" ")}
      >
        {props.value}
      </strong>
    </div>
  );
}

function AgentCard({ entry }: { entry: AgentEntry }) {
  return (
    <article className="card-panel rounded-[24px] p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold tracking-[-0.02em] text-[var(--text)]">
            {entry.name}
          </h3>
          <div className="mt-3">
            <Pill tone="teal">{entry.category}</Pill>
          </div>
        </div>
      </div>
      <p className="mt-4 text-sm leading-7 text-[var(--text-muted)]">{entry.description}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Pill tone="teal" mono>
          {entry.targetType}
        </Pill>
        <Pill tone="amber" mono>
          {entry.targetId}
        </Pill>
      </div>
      <div className="mt-5 flex items-center justify-between gap-3">
        <span className="text-sm text-[var(--text-muted)]">状态：{entry.status}</span>
        <Link
          href={`/agents/${entry.key}`}
          className="inline-flex min-h-11 items-center justify-center rounded-2xl border border-[rgba(18,32,40,0.1)] bg-white/70 px-4 text-sm font-semibold text-[var(--text)]"
        >
          查看详情
        </Link>
      </div>
    </article>
  );
}

function Field(props: { label: string; children: ReactNode }) {
  return (
    <label className="grid gap-2 text-sm font-semibold text-[var(--text)]">
      {props.label}
      {props.children}
    </label>
  );
}

function DarkBlock(props: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-[rgba(255,255,255,0.08)] bg-white/5 p-4">
      <strong className="block text-base font-semibold">{props.title}</strong>
      <p className="muted-copy mt-1 text-sm leading-7">{props.children}</p>
    </div>
  );
}

function FormDetailWorkspace({ entry }: { entry: AgentEntry }) {
  return (
    <div className="grid gap-5 xl:grid-cols-[0.95fr_1.05fr]">
      <SurfaceCard title="输入表单" pill="/agents/:id">
        <SchemaDrivenForm entry={entry} />
      </SurfaceCard>
      <DetailSupportPanel entry={entry} />
    </div>
  );
}

function ChatDetailWorkspace({ entry }: { entry: AgentEntry }) {
  return <AgentAssistantWorkspaceShell entry={entry} />;
}

function HybridDetailWorkspace({ entry }: { entry: AgentEntry }) {
  const preview = buildConversationWorkspacePreview(entry);

  return (
    <div className="grid gap-5 xl:grid-cols-2">
      <SurfaceCard title="结构化参数" pill="hybrid" pillTone="amber">
        <SchemaDrivenForm entry={entry} />
      </SurfaceCard>
      <SurfaceCard title="会话澄清区" pill="chat bridge" pillTone="teal">
        <div className="mt-4 grid gap-4">
          <div className="grid gap-3 rounded-[24px] bg-[linear-gradient(135deg,rgba(14,152,145,0.08),rgba(255,255,255,0.96))] p-4">
            {preview.messages.slice(0, 2).map((message, index) => (
              <ChatBubble
                key={`${message.tone}-${index}`}
                tone={message.tone}
                meta={message.meta}
              >
                {message.text}
              </ChatBubble>
            ))}
          </div>
          <div className="grid gap-3">
            {preview.prompts.slice(0, 2).map((prompt) => (
              <button
                key={prompt}
                type="button"
                className="rounded-2xl border border-[rgba(18,32,40,0.1)] bg-white/75 px-4 py-3 text-left text-sm font-medium text-[var(--text)]"
              >
                {prompt}
              </button>
            ))}
          </div>
          <Field label="先聊一轮需求">
            <textarea
              className="min-h-28 w-full rounded-2xl border border-[rgba(18,32,40,0.12)] bg-white/90 px-4 py-3 text-sm text-[var(--text)] outline-none"
              defaultValue=""
              placeholder={
                entry.detailConfig.composerPlaceholder ?? "输入你的上下文和目标"
              }
            />
          </Field>
          <p className="text-xs leading-6 text-[var(--text-muted)]">
            混合模式先用聊天澄清上下文，再把稳定参数回填到表单区，仍然遵守 Runtime 事件兜底和产品域最小存储边界。
          </p>
        </div>
      </SurfaceCard>
      <DetailSupportPanel entry={entry} />
    </div>
  );
}

function SchemaDrivenForm({ entry }: { entry: AgentEntry }) {
  return <EntryExecutionForm entry={entry} />;
}

function DetailSupportPanel({ entry }: { entry: AgentEntry }) {
  const fieldCount = getEntryFieldCount(entry);

  return (
    <SurfaceCard title="结果预览与说明" pill={entry.status} pillTone="amber">
      <p className="mt-4 text-sm leading-7 text-[var(--text-muted)]">
        右侧面板统一承载使用说明、输入摘要和预期产出结构。这样即使不同 Agent 的主工作区不同，
        页面骨架仍保持稳定。
      </p>
      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <MetricCard label="详情模式" value={getDetailModeLabel(entry.detailConfig.mode)} />
        <MetricCard label="字段数量" value={String(fieldCount)} mono />
        <MetricCard label="目标" value={entry.targetType} mono />
      </div>
      <div className="artifact-preview-light mt-4" />
      <div className="soft-dashed mt-4 rounded-3xl p-5">
        <strong className="block text-base font-semibold">页面回退策略</strong>
        <p className="mt-2 text-sm leading-7 text-[var(--text-muted)]">
          当后端未提供完整体验配置时，前端仍能基于 `inputSchema` 回退为基础表单，不会因为单个
          Agent 的差异而崩溃。
        </p>
      </div>
    </SurfaceCard>
  );
}

function ChatBubble(props: {
  tone: "assistant" | "user";
  meta: string | undefined;
  children: ReactNode;
}) {
  return (
    <div className={props.tone === "assistant" ? "max-w-[92%]" : "ml-auto max-w-[88%]"}>
      {props.meta ? (
        <span className="mb-2 block px-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
          {props.meta}
        </span>
      ) : null}
      <div
        className={[
          "rounded-[24px] px-4 py-3 text-sm leading-7",
          props.tone === "assistant"
            ? "bg-[var(--teal-soft)] text-[var(--text)]"
            : "bg-white text-[var(--text)] shadow-[0_12px_28px_rgba(18,32,40,0.08)]"
        ].join(" ")}
      >
        {props.children}
      </div>
    </div>
  );
}

type ConversationWorkspacePreview = {
  messages: Array<{
    tone: "assistant" | "user";
    text: string;
    meta?: string;
  }>;
  prompts: string[];
  events: ConversationEventPreview[];
};

type ConversationEventPreview = {
  kind: "artifact" | "error" | "fallback" | "message" | "status";
  title: string;
  summary: string;
  tone: "amber" | "rose" | "teal";
  tag: string;
};


function ConversationEventCard(props: { event: ConversationEventPreview }) {
  return (
    <article className="rounded-[24px] border border-[rgba(18,32,40,0.08)] bg-white/78 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <strong className="block text-base font-semibold text-[var(--text)]">
            {props.event.title}
          </strong>
          <p className="mt-1 text-sm leading-7 text-[var(--text-muted)]">
            {props.event.summary}
          </p>
        </div>
        <Pill tone={props.event.tone}>{props.event.tag}</Pill>
      </div>
    </article>
  );
}

function ProtocolMiniCard(props: { title: string; description: string }) {
  return (
    <div className="rounded-[22px] border border-[rgba(18,32,40,0.08)] bg-white/72 p-4">
      <strong className="block text-base font-semibold text-[var(--text)]">
        {props.title}
      </strong>
      <p className="mt-2 text-sm leading-7 text-[var(--text-muted)]">
        {props.description}
      </p>
    </div>
  );
}

function getDetailModeLabel(mode: AgentDetailConfig["mode"]) {
  switch (mode) {
    case "chat":
      return "聊天型";
    case "hybrid":
      return "混合型";
    case "form":
    default:
      return "表单型";
  }
}

function getDefaultHighlights(mode: AgentDetailConfig["mode"]) {
  switch (mode) {
    case "chat":
      return ["直接进入对话", "适合自然语言需求", "连续追问成本低"];
    case "hybrid":
      return ["先聊后填", "澄清后再执行", "保留结构化校验"];
    case "form":
    default:
      return ["结构化输入", "适合一次性提交", "前端可即时校验"];
  }
}

function buildConversationWorkspacePreview(
  entry: AgentEntry
): ConversationWorkspacePreview {
  const prompts =
    entry.detailConfig.suggestedPrompts?.length
      ? entry.detailConfig.suggestedPrompts
      : [
          "先告诉我你要解决的问题",
          "你可以直接输入一个真实任务",
          "也可以先询问这个 Agent 能做什么"
        ];

  return {
    messages: [
      {
        tone: "assistant",
        meta: "runtime welcome",
        text:
          entry.detailConfig.welcomeMessage ??
          "你好，我会先在 Runtime 中建立本次会话上下文，再开始处理你的问题。"
      },
      {
        tone: "user",
        meta: "user prompt",
        text: prompts[0] ?? "先帮我解释一下这个 Agent 的能力。"
      },
      {
        tone: "assistant",
        meta: "normalized preview",
        text:
          entry.detailConfig.mode === "hybrid"
            ? "我先通过对话补齐上下文，再建议你把稳定参数回填到左侧表单。"
            : "我会持续返回状态、消息和产物事件；如果遇到未知结构，会先降级为通用结果卡片。"
      }
    ],
    prompts,
    events: [
      {
        kind: "status",
        title: "状态事件",
        summary: "首包先进入 running，后续可落 completed / failed / waiting_input。",
        tone: "teal",
        tag: "status"
      },
      {
        kind: "message",
        title: "文本事件",
        summary: "主会话区优先展示 assistant 文本流，避免用户等待完整结果后才看到反馈。",
        tone: "teal",
        tag: "message"
      },
      {
        kind: "artifact",
        title: "Artifact 事件",
        summary: "结构化结果先进入通用产物通道，再由渲染器注册表决定专用展示。",
        tone: "amber",
        tag: "artifact"
      },
      {
        kind: "fallback",
        title: "未知事件兜底",
        summary: "出现新事件类型或新 Artifact kind 时，先渲染安全卡片，不直接使页面失败。",
        tone: "amber",
        tag: "fallback"
      },
      {
        kind: "error",
        title: "错误事件",
        summary: "鉴权失败、目标不存在或流中断都应映射为稳定错误提示，并保留重试入口。",
        tone: "rose",
        tag: "error"
      }
    ]
  };
}

function Message(props: { tone: "user" | "ai"; children: ReactNode }) {
  return (
    <div
      className={[
        "rounded-[18px] border border-[rgba(255,255,255,0.08)] p-4 text-sm leading-7 text-[var(--text-inverse)]",
        props.tone === "user" ? "bg-[rgba(15,143,135,0.1)]" : "bg-[rgba(217,119,6,0.12)]"
      ].join(" ")}
    >
      {props.children}
    </div>
  );
}

function Pill(props: {
  children: ReactNode;
  tone: "teal" | "amber" | "rose";
  mono?: boolean;
  dark?: boolean;
}) {
  const toneMap = {
    teal: props.dark
      ? "bg-[rgba(15,143,135,0.16)] text-[#8ee5de]"
      : "bg-[var(--teal-soft)] text-[var(--teal)]",
    amber: props.dark
      ? "bg-[rgba(217,119,6,0.18)] text-[#ffd49a]"
      : "bg-[var(--amber-soft)] text-[var(--amber)]",
    rose: props.dark
      ? "bg-[rgba(211,93,110,0.18)] text-[#ffc2cb]"
      : "bg-[var(--rose-soft)] text-[var(--rose)]"
  };

  return (
    <span
      className={[
        "inline-flex min-h-9 items-center justify-center rounded-full px-3 text-xs font-semibold",
        toneMap[props.tone],
        props.mono ? "mono" : ""
      ].join(" ")}
    >
      {props.children}
    </span>
  );
}
