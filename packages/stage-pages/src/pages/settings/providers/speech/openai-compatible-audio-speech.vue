<script setup lang="ts">
import { OpenAICompatibleSpeechSettings } from '@proj-airi/stage-ui/components'
import { OPENAI_COMPATIBLE_SPEECH_PROVIDER_ID } from '@proj-airi/stage-ui/libs/providers/custom-speech'
</script>

<template>
  <OpenAICompatibleSpeechSettings :provider-id="OPENAI_COMPATIBLE_SPEECH_PROVIDER_ID" />
</template>

<route lang="yaml">
meta:
  layout: settings
  stageTransition:
    name: slide
</route>
