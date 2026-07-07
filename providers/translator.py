import json

import hashlib


def stable_conversation_id(model_id: str, system_prompt: str, messages: list) -> str:
    anchor = ""
    for msg in messages or []:
        if msg.get("role") == "user":
            anchor = extract_text_content(msg.get("content", ""))[:200]
            break
    raw = "\n".join([model_id or "", system_prompt or "", anchor or ""])
    digest = hashlib.sha256(raw.encode("utf-8")).hexdigest()[:32]
    return f"conv_{digest}"



def extract_text_content(content) -> str:
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        parts = []
        for item in content:
            if isinstance(item, dict):
                item_type = item.get("type")
                if item_type in ("text", "input_text", "output_text"):
                    parts.append(item.get("text", ""))
                elif item_type == "tool_result":
                    parts.append(extract_text_content(item.get("content", "")))
                elif item_type == "tool_use":
                    parts.append(json.dumps({"tool": item.get("name"), "input": item.get("input", {})}, ensure_ascii=False))
        return "\n".join(part for part in parts if part)
    return ""


def extract_tool_results(content) -> list:
    results = []
    if not isinstance(content, list):
        return results
    for item in content:
        if not isinstance(item, dict) or item.get("type") != "tool_result":
            continue
        results.append({
            "toolUseId": item.get("tool_use_id") or item.get("toolUseId") or item.get("id") or "",
            "content": [{"text": extract_text_content(item.get("content", ""))}],
            "status": "error" if (item.get("is_error") or item.get("isError")) else "success",
        })
    return results


def extract_tool_uses(content) -> list:
    uses = []
    if not isinstance(content, list):
        return uses
    for item in content:
        if not isinstance(item, dict) or item.get("type") != "tool_use":
            continue
        uses.append({
            "toolUseId": item.get("id") or item.get("toolUseId") or item.get("tool_use_id") or "",
            "name": item.get("name") or "tool",
            "input": item.get("input") or {},
        })
    return uses


def approximate_tokens_from_text(text: str) -> int:
    if not text:
        return 0
    return max(1, len(text) // 4)


def estimate_messages_tokens(body: dict) -> int:
    total_text = []
    system = body.get("system")
    if system:
        total_text.append(extract_text_content(system))
    for message in body.get("messages", []) or []:
        total_text.append(str(message.get("role", "")))
        total_text.append(extract_text_content(message.get("content", "")))
    for tool in body.get("tools", []) or []:
        total_text.append(json.dumps(tool, ensure_ascii=False))
    return approximate_tokens_from_text("\n".join(total_text))


def anthropic_to_openai_messages(messages: list) -> list:
    converted = []
    for message in messages or []:
        role = message.get("role", "user")
        content = message.get("content", "")
        text = extract_text_content(content) if isinstance(content, list) else str(content or "")
        converted.append({"role": role, "content": text})
    return converted


def openai_to_anthropic_messages(messages: list) -> list:
    converted = []
    for message in messages or []:
        role = message.get("role", "user")
        if role == "system":
            continue
        converted.append({
            "role": "assistant" if role == "assistant" else "user",
            "content": message.get("content", "") or "",
        })
    return converted


def openai_system_prompt(messages: list) -> str:
    return "\n".join(
        str(message.get("content", ""))
        for message in messages or []
        if message.get("role") == "system" and message.get("content")
    )



def convert_claude_tools(tools: list) -> tuple[list, dict]:
    kiro_tools = []
    tool_name_map = {}
    for tool in tools or []:
        if not isinstance(tool, dict):
            continue
        name = tool.get("name") or "tool"
        safe_name = name.replace("-", "_")
        tool_name_map[safe_name] = name
        desc = (tool.get("description") or "")[:10237]
        schema = tool.get("input_schema") or tool.get("inputSchema") or {"type": "object", "properties": {}}
        kiro_tools.append({
            "toolSpecification": {
                "name": safe_name,
                "description": desc,
                "inputSchema": {"json": schema},
            }
        })
    return kiro_tools, tool_name_map


def current_tool_result_ids(tool_results: list) -> set:
    return {r.get("toolUseId") for r in tool_results or [] if r.get("toolUseId")}


def last_assistant_tool_use_ids(history: list) -> set:
    for msg in reversed(history or []):
        assistant = msg.get("assistantResponseMessage") if isinstance(msg, dict) else None
        if assistant is None:
            continue
        return {t.get("toolUseId") for t in assistant.get("toolUses") or [] if t.get("toolUseId")}
    return set()


def tool_results_match_last_assistant(history: list, tool_results: list) -> bool:
    result_ids = current_tool_result_ids(tool_results)
    if not result_ids:
        return False
    return result_ids.issubset(last_assistant_tool_use_ids(history))


def build_tool_results_continuation(tool_results: list) -> str:
    lines = ["Tool results:"]
    for result in tool_results or []:
        text = "\n".join(part.get("text", "") for part in result.get("content") or [] if isinstance(part, dict))
        lines.append(f"- {result.get('toolUseId')}: {text}")
    return "\n".join(lines)



def thinking_enabled(body: dict, model_id: str) -> bool:
    thinking = body.get("thinking") or {}
    if isinstance(thinking, dict) and thinking.get("type") == "enabled":
        return True
    return str(model_id or "").endswith("-thinking")

def trim_leading_assistant_history(history: list) -> list:
    items = list(history or [])
    while items and items[0].get("assistantResponseMessage") is not None:
        items.pop(0)
    return items


def flatten_tool_context_message(msg: dict) -> dict:
    user = msg.get("userInputMessage") if isinstance(msg, dict) else None
    if not isinstance(user, dict):
        return msg
    ctx = user.get("userInputMessageContext")
    if not isinstance(ctx, dict):
        return msg
    tool_results = ctx.get("toolResults") or []
    if not tool_results:
        return msg
    content = user.get("content") or ""
    folded = build_tool_results_continuation(tool_results)
    user = {**user, "content": (content + "\n\n" + folded).strip()}
    user.pop("userInputMessageContext", None)
    return {"userInputMessage": user}


def sanitize_kiro_history(history: list, active_tool_result_ids: set | None = None) -> list:
    active_tool_result_ids = active_tool_result_ids or set()
    clean = []
    for msg in trim_leading_assistant_history(history):
        assistant = msg.get("assistantResponseMessage") if isinstance(msg, dict) else None
        if isinstance(assistant, dict):
            tool_uses = assistant.get("toolUses") or []
            if tool_uses:
                kept = [t for t in tool_uses if t.get("toolUseId") in active_tool_result_ids]
                if kept:
                    clean.append({"assistantResponseMessage": {**assistant, "toolUses": kept}})
                else:
                    content = assistant.get("content") or ""
                    if content:
                        clean.append({"assistantResponseMessage": {"content": content}})
                continue
        clean.append(flatten_tool_context_message(msg))
    return clean


def compact_kiro_history(history: list, max_messages: int = 30) -> list:
    history = trim_leading_assistant_history(history)
    if len(history) <= max_messages:
        return history
    kept = history[-max_messages:]
    if kept and kept[0].get("assistantResponseMessage") is not None:
        kept.insert(0, {"userInputMessage": {"content": "[Earlier conversation history was truncated to fit the model input limit.]", "origin": "AI_EDITOR"}})
    return kept

def anthropic_messages_to_kiro_state(messages: list, model_id: str) -> tuple[str, list, list, bool]:
    current_user_content = ""
    current_tool_results = []
    history = []

    for index, message in enumerate(messages or []):
        is_last = index == len(messages or []) - 1
        role = message.get("role", "user")
        content = message.get("content", "")
        text = extract_text_content(content)

        if role == "assistant":
            tool_uses = extract_tool_uses(content)
            history.append({
                "assistantResponseMessage": {
                    "content": text or "",
                    "toolUses": tool_uses,
                }
            })
            continue

        tool_results = extract_tool_results(content)
        if is_last:
            current_tool_results = tool_results
            current_user_content = text
            continue

        user_msg = {"content": text, "modelId": model_id, "origin": "AI_EDITOR"}
        if tool_results:
            user_msg["userInputMessageContext"] = {"toolResults": tool_results}
        history.append({"userInputMessage": user_msg})

    keep_current_tool_results = tool_results_match_last_assistant(history, current_tool_results)
    active_ids = current_tool_result_ids(current_tool_results) if keep_current_tool_results else set()
    history = sanitize_kiro_history(history, active_ids)
    if current_tool_results and not keep_current_tool_results:
        current_user_content = current_user_content or build_tool_results_continuation(current_tool_results)
        current_tool_results = []
    history = compact_kiro_history(history, 30)

    return current_user_content, history, current_tool_results, keep_current_tool_results

