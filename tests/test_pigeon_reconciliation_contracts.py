"""Compatibility checks at the current request, persistence, and fallback boundaries."""
import asyncio
import json
from unittest.mock import MagicMock

import httpx
import pytest

from src import llm_core
from src.agent_evidence import infer_completion_requirements
from src.agent_loop import _agent_route_tool_mode
from src.turn_contract import required_read_operation_for_request, requested_capabilities, selected_tools_for_request


def test_saved_editor_lookup_then_read_has_no_disk_or_verifier_requirement():
    request = (
        'Use manage_documents to list saved editor documents matching hello.html, then read '
        'the matching document. Report its title. This is the editor library, not indexed personal documents.'
    )
    assert selected_tools_for_request(request) == {'manage_documents'}
    assert requested_capabilities(request, workspace=True) == {'documents'}
    assert required_read_operation_for_request(request) is None
    assert not infer_completion_requirements(request).required_artifacts
    assert not infer_completion_requirements(request).verifier_required


@pytest.mark.parametrize('request_text', [
    'Read the saved document hello.html in the document editor.',
    'List generated documents matching report.pdf.',
])
def test_saved_editor_input_is_not_a_completion_artifact(request_text):
    assert not infer_completion_requirements(request_text).required_artifacts


def test_explicit_write_after_read_still_has_a_completion_obligation():
    request = 'Read saved document input.html, then create output.html in my workspace.'
    assert infer_completion_requirements(request).required_artifacts == ('output.html',)
    request = 'Use manage_documents to read a draft, then write output.html in my workspace.'
    assert 'shell_files' in requested_capabilities(request, workspace=True)
    assert selected_tools_for_request(request) != {'manage_documents'}


@pytest.mark.parametrize('followup', ['search the web for sources', 'list my emails'])
def test_compound_editor_request_preserves_other_tools(followup):
    assert selected_tools_for_request('Use manage_documents to read a draft, then ' + followup) != {'manage_documents'}


def test_tool_routing_does_not_assume_a_similarly_named_model_is_gpt6(monkeypatch):
    import core.database

    db = MagicMock()
    db.query.return_value.filter.return_value.all.return_value = []
    monkeypatch.setattr(core.database, 'SessionLocal', lambda: db)
    endpoint = 'http://127.0.0.1:7018/v1/chat/completions'
    assert _agent_route_tool_mode(endpoint, 'gpt-60-example') == (False, False, False)
    assert _agent_route_tool_mode(endpoint, 'org/gpt-6-luna') == (True, False, False)


def guard_response():
    return httpx.Response(402, json={'error': {
        'type': 'pigeon_budget_block',
        'origin': 'pigeon_budget_guard',
        'code': 'budget_blocked',
        'message': 'PIGEON local test budget: allowance held.',
    }})


ROUTES = [
    ('http://127.0.0.1:7018/v1/chat/completions', 'gpt-6-luna', {}),
    ('https://backup.example.test/v1/chat/completions', 'backup', {}),
]
MESSAGES = [{'role': 'user', 'content': 'Fixture budget boundary'}]


async def test_stream_budget_error_stops_before_backup(monkeypatch):
    requests = []

    async def transport(request):
        requests.append(request.url.host)
        assert request.url.host == '127.0.0.1', 'fallback would dispatch after a budget rejection'
        return guard_response()

    monkeypatch.setattr(llm_core, '_is_host_dead', lambda _: False)
    monkeypatch.setattr(llm_core, 'note_model_activity', lambda *_: None)
    async with httpx.AsyncClient(transport=httpx.MockTransport(transport)) as client:
        monkeypatch.setattr(llm_core, '_get_http_client', lambda: client)
        chunks = [chunk async for chunk in llm_core.stream_llm_with_fallback(ROUTES, MESSAGES)]
    errors = [json.loads(chunk.splitlines()[1][6:]) for chunk in chunks if chunk.startswith('event: error')]
    assert requests == ['127.0.0.1']
    assert errors == [{
        'status': 402, 'text': 'PIGEON local test budget: allowance held.',
        'origin': 'pigeon_budget_guard', 'fallback_eligible': False,
    }]


async def test_buffered_budget_error_stops_sync_and_async_fallback(monkeypatch):
    requests = []

    def transport(url, *args, **kwargs):
        requests.append(url)
        assert url == ROUTES[0][0], 'fallback would dispatch after a budget rejection'
        return guard_response()

    async def async_transport(client, url, *args, **kwargs):
        return transport(url)

    monkeypatch.setattr(llm_core, 'httpx_post_kimi_aware', transport)
    monkeypatch.setattr(llm_core, 'httpx_post_kimi_aware_async', async_transport)
    monkeypatch.setattr(llm_core, '_get_http_client', lambda: object())
    monkeypatch.setattr(llm_core, '_get_cached_response', lambda *args, **kwargs: None)
    monkeypatch.setattr(llm_core, '_is_host_dead', lambda _: False)
    monkeypatch.setattr(llm_core, 'note_model_activity', lambda *_: None)
    with pytest.raises(llm_core._LocalBudgetHTTPException, match='allowance held'):
        llm_core.llm_call_with_fallback(ROUTES, MESSAGES)
    with pytest.raises(llm_core._LocalBudgetHTTPException, match='allowance held'):
        await llm_core.llm_call_async_with_fallback(ROUTES, MESSAGES)
    assert requests == [ROUTES[0][0], ROUTES[0][0]]


async def test_cancel_before_queued_task_starts_releases_foreground_id(monkeypatch):
    from src.task_scheduler import TaskScheduler

    scheduler = TaskScheduler(None)
    monkeypatch.setattr(scheduler, '_mark_run_aborted', lambda *args: False)
    assert await scheduler.run_task_now('queued', foreground=True)
    handle = scheduler._task_handles['queued']
    assert await scheduler.stop_task('queued')
    with pytest.raises(asyncio.CancelledError):
        await handle
    assert 'queued' not in scheduler._executing
    assert 'queued' not in scheduler._foreground_tasks
    assert 'queued' not in scheduler._task_handles


async def test_research_does_not_repeat_provider_dispatch_after_budget_rejection(monkeypatch):
    from src.deep_research import DeepResearcher

    researcher = DeepResearcher.__new__(DeepResearcher)
    researcher.llm_endpoint, researcher.llm_model, researcher.llm_headers = ROUTES[0]
    dispatches = []

    async def reject(**kwargs):
        dispatches.append(kwargs["url"])
        raise llm_core._LocalBudgetHTTPException(402, "Local budget held.")

    monkeypatch.setattr(llm_core, "llm_call_async", reject)
    for _ in range(2):
        with pytest.raises(llm_core._LocalBudgetHTTPException, match="Local budget held"):
            await researcher._llm(MESSAGES)
    assert dispatches == [ROUTES[0][0]]
