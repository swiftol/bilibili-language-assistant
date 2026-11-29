const __biliBlockRender = (()=>{
const _Vue = Vue

return function render(_ctx, _cache) {
  with (_ctx) {
    const { createElementVNode: _createElementVNode, vModelCheckbox: _vModelCheckbox, withDirectives: _withDirectives, createTextVNode: _createTextVNode, vModelText: _vModelText, renderList: _renderList, Fragment: _Fragment, openBlock: _openBlock, createElementBlock: _createElementBlock, toDisplayString: _toDisplayString, vShow: _vShow, createCommentVNode: _createCommentVNode, normalizeStyle: _normalizeStyle } = _Vue

    return (_openBlock(), _createElementBlock(_Fragment, null, [
      _createElementVNode("div", { id: "menuTitle" }, "Bilibili按标签、标题、时长、UP主屏蔽视频 v1.5.0"),
      _createElementVNode("div", { id: "menuOptionsList" }, [
        _createElementVNode("div", { class: "menuOptions" }, [
          _createElementVNode("div", { class: "titleLabelLeft" }, [
            _createElementVNode("label", { title: "不需要API，网页上直接有标题信息" }, [
              _withDirectives(_createElementVNode("input", {
                type: "checkbox",
                "onUpdate:modelValue": $event => ((menuUiSettings.blockedTitle_Switch) = $event)
              }, null, 8 /* PROPS */, ["onUpdate:modelValue"]), [
                [_vModelCheckbox, menuUiSettings.blockedTitle_Switch]
              ]),
              _createTextVNode("按标题屏蔽视频(?)")
            ])
          ]),
          _createElementVNode("div", { class: "titleLabelRight" }, [
            _createElementVNode("label", { title: "正则是什么可以问AI，你也可以理解成模糊匹配" }, [
              _withDirectives(_createElementVNode("input", {
                type: "checkbox",
                "onUpdate:modelValue": $event => ((menuUiSettings.blockedTitle_UseRegular) = $event)
              }, null, 8 /* PROPS */, ["onUpdate:modelValue"]), [
                [_vModelCheckbox, menuUiSettings.blockedTitle_UseRegular]
              ]),
              _createTextVNode("启用正则(?)")
            ])
          ]),
          _withDirectives(_createElementVNode("input", {
            type: "text",
            placeholder: "多项输入请用英文逗号间隔",
            spellcheck: "false",
            "onUpdate:modelValue": $event => ((tempInputValue.blockedTitle_Array) = $event)
          }, null, 8 /* PROPS */, ["onUpdate:modelValue"]), [
            [_vModelText, tempInputValue.blockedTitle_Array]
          ]),
          _createElementVNode("button", {
            onClick: $event => (addArrayButton(tempInputValue, menuUiSettings, 'blockedTitle_Array'))
          }, "添加", 8 /* PROPS */, ["onClick"]),
          _createElementVNode("ul", null, [
            (_openBlock(true), _createElementBlock(_Fragment, null, _renderList(menuUiSettings.blockedTitle_Array, (value, index) => {
              return (_openBlock(), _createElementBlock("li", null, [
                _createTextVNode(_toDisplayString(getDisplayText(value, index)), 1 /* TEXT */),
                _createElementVNode("button", {
                  onClick: $event => (delArrayButton(index, menuUiSettings.blockedTitle_Array))
                }, "×", 8 /* PROPS */, ["onClick"])
              ]))
            }), 256 /* UNKEYED_FRAGMENT */))
          ])
        ]),
        _createElementVNode("div", { class: "menuOptions" }, [
          _createElementVNode("div", { class: "titleLabelLeft" }, [
            _createElementVNode("label", { title: "大部分情况也是可以在网页上直接拿到" }, [
              _withDirectives(_createElementVNode("input", {
                type: "checkbox",
                "onUpdate:modelValue": $event => ((menuUiSettings.blockedNameOrUid_Switch) = $event)
              }, null, 8 /* PROPS */, ["onUpdate:modelValue"]), [
                [_vModelCheckbox, menuUiSettings.blockedNameOrUid_Switch]
              ]),
              _createTextVNode("按UP名称或Uid屏蔽视频(?)")
            ])
          ]),
          _createElementVNode("div", { class: "titleLabelRight" }, [
            _createElementVNode("label", { title: "正则是什么可以问AI，你也可以理解成模糊匹配" }, [
              _withDirectives(_createElementVNode("input", {
                type: "checkbox",
                "onUpdate:modelValue": $event => ((menuUiSettings.blockedNameOrUid_UseRegular) = $event)
              }, null, 8 /* PROPS */, ["onUpdate:modelValue"]), [
                [_vModelCheckbox, menuUiSettings.blockedNameOrUid_UseRegular]
              ]),
              _createTextVNode("启用正则(?)")
            ])
          ]),
          _withDirectives(_createElementVNode("input", {
            type: "text",
            placeholder: "多项输入请用英文逗号间隔",
            spellcheck: "false",
            "onUpdate:modelValue": $event => ((tempInputValue.blockedNameOrUid_Array) = $event)
          }, null, 8 /* PROPS */, ["onUpdate:modelValue"]), [
            [_vModelText, tempInputValue.blockedNameOrUid_Array]
          ]),
          _createElementVNode("button", {
            onClick: $event => (addArrayButton(tempInputValue, menuUiSettings, 'blockedNameOrUid_Array'))
          }, "添加", 8 /* PROPS */, ["onClick"]),
          _createElementVNode("ul", null, [
            (_openBlock(true), _createElementBlock(_Fragment, null, _renderList(menuUiSettings.blockedNameOrUid_Array, (value, index) => {
              return (_openBlock(), _createElementBlock("li", null, [
                _createTextVNode(_toDisplayString(getDisplayText(value, index)), 1 /* TEXT */),
                _createElementVNode("button", {
                  onClick: $event => (delArrayButton(index, menuUiSettings.blockedNameOrUid_Array))
                }, "×", 8 /* PROPS */, ["onClick"])
              ]))
            }), 256 /* UNKEYED_FRAGMENT */))
          ])
        ]),
        _createElementVNode("div", { class: "menuOptions" }, [
          _createElementVNode("div", { class: "titleLabelLeft" }, [
            _createElementVNode("label", { title: "标签API，要注意有一些标签可能是分区" }, [
              _withDirectives(_createElementVNode("input", {
                type: "checkbox",
                "onUpdate:modelValue": $event => ((menuUiSettings.blockedTag_Switch) = $event)
              }, null, 8 /* PROPS */, ["onUpdate:modelValue"]), [
                [_vModelCheckbox, menuUiSettings.blockedTag_Switch]
              ]),
              _createTextVNode("按标签屏蔽视频(?)")
            ])
          ]),
          _createElementVNode("div", { class: "titleLabelRight" }, [
            _createElementVNode("label", { title: "正则是什么可以问AI，你也可以理解成模糊匹配" }, [
              _withDirectives(_createElementVNode("input", {
                type: "checkbox",
                "onUpdate:modelValue": $event => ((menuUiSettings.blockedTag_UseRegular) = $event)
              }, null, 8 /* PROPS */, ["onUpdate:modelValue"]), [
                [_vModelCheckbox, menuUiSettings.blockedTag_UseRegular]
              ]),
              _createTextVNode("启用正则(?)")
            ])
          ]),
          _withDirectives(_createElementVNode("input", {
            type: "text",
            placeholder: "多项输入请用英文逗号间隔",
            spellcheck: "false",
            "onUpdate:modelValue": $event => ((tempInputValue.blockedTag_Array) = $event)
          }, null, 8 /* PROPS */, ["onUpdate:modelValue"]), [
            [_vModelText, tempInputValue.blockedTag_Array]
          ]),
          _createElementVNode("button", {
            onClick: $event => (addArrayButton(tempInputValue, menuUiSettings, 'blockedTag_Array'))
          }, "添加", 8 /* PROPS */, ["onClick"]),
          _createElementVNode("ul", null, [
            (_openBlock(true), _createElementBlock(_Fragment, null, _renderList(menuUiSettings.blockedTag_Array, (value, index) => {
              return (_openBlock(), _createElementBlock("li", null, [
                _createTextVNode(_toDisplayString(getDisplayText(value, index)), 1 /* TEXT */),
                _createElementVNode("button", {
                  onClick: $event => (delArrayButton(index, menuUiSettings.blockedTag_Array))
                }, "×", 8 /* PROPS */, ["onClick"])
              ]))
            }), 256 /* UNKEYED_FRAGMENT */))
          ])
        ]),
        _createElementVNode("div", { class: "menuOptions" }, [
          _createElementVNode("div", { class: "titleLabelLeft" }, [
            _createElementVNode("label", { title: "标签API，视频包含一对指定标签时才会生效，\n专门用来屏蔽引战视频，例如：原神|鸣潮\n这就看不到所有同时带“原神”“鸣潮”两个标签的视频。\n要注意有一些标签可能是分区" }, [
              _withDirectives(_createElementVNode("input", {
                type: "checkbox",
                "onUpdate:modelValue": $event => ((menuUiSettings.doubleBlockedTag_Switch) = $event)
              }, null, 8 /* PROPS */, ["onUpdate:modelValue"]), [
                [_vModelCheckbox, menuUiSettings.doubleBlockedTag_Switch]
              ]),
              _createTextVNode("按双重标签屏蔽视频(?)")
            ])
          ]),
          _createElementVNode("div", { class: "titleLabelRight" }, [
            _createElementVNode("label", { title: "正则是什么可以问AI，你也可以理解成模糊匹配" }, [
              _withDirectives(_createElementVNode("input", {
                type: "checkbox",
                "onUpdate:modelValue": $event => ((menuUiSettings.doubleBlockedTag_UseRegular) = $event)
              }, null, 8 /* PROPS */, ["onUpdate:modelValue"]), [
                [_vModelCheckbox, menuUiSettings.doubleBlockedTag_UseRegular]
              ]),
              _createTextVNode("启用正则(?)")
            ])
          ]),
          _withDirectives(_createElementVNode("input", {
            type: "text",
            placeholder: "多项输入请用英文逗号间隔(以\"A标签|B标签\"格式添加)",
            spellcheck: "false",
            "onUpdate:modelValue": $event => ((tempInputValue.doubleBlockedTag_Array) = $event)
          }, null, 8 /* PROPS */, ["onUpdate:modelValue"]), [
            [_vModelText, tempInputValue.doubleBlockedTag_Array]
          ]),
          _createElementVNode("button", {
            onClick: $event => (addArrayButton(tempInputValue, menuUiSettings, 'doubleBlockedTag_Array' ))
          }, "添加", 8 /* PROPS */, ["onClick"]),
          _createElementVNode("ul", null, [
            (_openBlock(true), _createElementBlock(_Fragment, null, _renderList(menuUiSettings.doubleBlockedTag_Array, (value, index) => {
              return (_openBlock(), _createElementBlock("li", null, [
                _createTextVNode(_toDisplayString(getDisplayText(value, index)), 1 /* TEXT */),
                _createElementVNode("button", {
                  onClick: $event => (delArrayButton(index, menuUiSettings.doubleBlockedTag_Array))
                }, "×", 8 /* PROPS */, ["onClick"])
              ]))
            }), 256 /* UNKEYED_FRAGMENT */))
          ])
        ]),
        _createElementVNode("div", { class: "menuOptions" }, [
          _createElementVNode("label", { title: "视频API，是拿到视频的充电视频标记后判断的" }, [
            _withDirectives(_createElementVNode("input", {
              type: "checkbox",
              "onUpdate:modelValue": $event => ((menuUiSettings.blockedChargingExclusive_Switch) = $event)
            }, null, 8 /* PROPS */, ["onUpdate:modelValue"]), [
              [_vModelCheckbox, menuUiSettings.blockedChargingExclusive_Switch]
            ]),
            _createTextVNode("屏蔽充电专属的视频(?)")
          ])
        ]),
        _createElementVNode("div", { class: "menuOptions" }, [
          _createElementVNode("div", { class: "titleLabelLeft" }, [
            _createElementVNode("label", { title: "视频API，是拿到视频的收藏数和投币数后计算出比例后判断的，\n简单来说，它可以一定程度上判断这个视频是不是刷数据的低质视频。\n高质量的原创视频，收藏/投币的比，一般都不会高于5，\n小于1反而是常态，高于10的有高概率是刷数据的视频。\n具体的原理，请查看 v1.3.0 更新日志中的三个链接。\n(只会处理播放数5000+、收藏数50+、发布时间2小时+的视频)\n！！！对教程类视频可能会有严重误伤！！！" }, [
              _withDirectives(_createElementVNode("input", {
                type: "checkbox",
                "onUpdate:modelValue": $event => ((menuUiSettings.blockedAboveFavoriteCoinRatio_Switch) = $event)
              }, null, 8 /* PROPS */, ["onUpdate:modelValue"]), [
                [_vModelCheckbox, menuUiSettings.blockedAboveFavoriteCoinRatio_Switch]
              ]),
              _createTextVNode("屏蔽高于此收藏/投币比的视频(?)")
            ])
          ]),
          _withDirectives(_createElementVNode("input", {
            type: "number",
            spellcheck: "false",
            "onUpdate:modelValue": $event => ((menuUiSettings.blockedAboveFavoriteCoinRatio) = $event)
          }, null, 8 /* PROPS */, ["onUpdate:modelValue"]), [
            [_vModelText, menuUiSettings.blockedAboveFavoriteCoinRatio]
          ]),
          _createElementVNode("label")
        ]),
        _createElementVNode("div", { class: "menuOptions" }, [
          _createElementVNode("label", { title: "视频API，是拿到视频的分辨率后判断的" }, [
            _withDirectives(_createElementVNode("input", {
              type: "checkbox",
              "onUpdate:modelValue": $event => ((menuUiSettings.blockedPortraitVideo_Switch) = $event)
            }, null, 8 /* PROPS */, ["onUpdate:modelValue"]), [
              [_vModelCheckbox, menuUiSettings.blockedPortraitVideo_Switch]
            ]),
            _createTextVNode("屏蔽竖屏视频(?)")
          ])
        ]),
        _createElementVNode("div", { class: "menuOptions" }, [
          _createElementVNode("div", { class: "titleLabelLeft" }, [
            _createElementVNode("label", { title: "视频API，是拿到视频的时长后判断的" }, [
              _withDirectives(_createElementVNode("input", {
                type: "checkbox",
                "onUpdate:modelValue": $event => ((menuUiSettings.blockedShortDuration_Switch) = $event)
              }, null, 8 /* PROPS */, ["onUpdate:modelValue"]), [
                [_vModelCheckbox, menuUiSettings.blockedShortDuration_Switch]
              ]),
              _createTextVNode("屏蔽低于此时长的视频(?)")
            ])
          ]),
          _withDirectives(_createElementVNode("input", {
            type: "number",
            spellcheck: "false",
            "onUpdate:modelValue": $event => ((menuUiSettings.blockedShortDuration) = $event)
          }, null, 8 /* PROPS */, ["onUpdate:modelValue"]), [
            [_vModelText, menuUiSettings.blockedShortDuration]
          ]),
          _createElementVNode("label", null, "秒")
        ]),
        _createElementVNode("div", { class: "menuOptions" }, [
          _createElementVNode("div", { class: "titleLabelLeft" }, [
            _createElementVNode("label", { title: "视频API，是拿到视频的播放量后判断的" }, [
              _withDirectives(_createElementVNode("input", {
                type: "checkbox",
                "onUpdate:modelValue": $event => ((menuUiSettings.blockedBelowVideoViews_Switch) = $event)
              }, null, 8 /* PROPS */, ["onUpdate:modelValue"]), [
                [_vModelCheckbox, menuUiSettings.blockedBelowVideoViews_Switch]
              ]),
              _createTextVNode("屏蔽低于此播放量的视频(?)")
            ])
          ]),
          _withDirectives(_createElementVNode("input", {
            type: "number",
            spellcheck: "false",
            "onUpdate:modelValue": $event => ((menuUiSettings.blockedBelowVideoViews) = $event)
          }, null, 8 /* PROPS */, ["onUpdate:modelValue"]), [
            [_vModelText, menuUiSettings.blockedBelowVideoViews]
          ]),
          _createElementVNode("label", null, "次")
        ]),
        _createElementVNode("div", { class: "menuOptions" }, [
          _createElementVNode("div", { class: "titleLabelLeft" }, [
            _createElementVNode("label", { title: "视频API，是拿到视频的播放量和点赞数后判断的\n意义不大，推荐使用 收藏/投币比 屏蔽" }, [
              _withDirectives(_createElementVNode("input", {
                type: "checkbox",
                "onUpdate:modelValue": $event => ((menuUiSettings.blockedBelowLikesRate_Switch) = $event)
              }, null, 8 /* PROPS */, ["onUpdate:modelValue"]), [
                [_vModelCheckbox, menuUiSettings.blockedBelowLikesRate_Switch]
              ]),
              _createTextVNode("屏蔽低于此点赞率的视频(?)")
            ])
          ]),
          _withDirectives(_createElementVNode("input", {
            type: "number",
            spellcheck: "false",
            "onUpdate:modelValue": $event => ((menuUiSettings.blockedBelowLikesRate) = $event)
          }, null, 8 /* PROPS */, ["onUpdate:modelValue"]), [
            [_vModelText, menuUiSettings.blockedBelowLikesRate]
          ]),
          _createElementVNode("label", null, "%")
        ]),
        _createElementVNode("div", { class: "menuOptions" }, [
          _createElementVNode("div", { class: "titleLabelLeft" }, [
            _createElementVNode("label", { title: "视频API，是拿到视频的播放量和投币数后判断的\n意义不大，推荐使用 收藏/投币比 屏蔽" }, [
              _withDirectives(_createElementVNode("input", {
                type: "checkbox",
                "onUpdate:modelValue": $event => ((menuUiSettings.blockedBelowCoinRate_Switch) = $event)
              }, null, 8 /* PROPS */, ["onUpdate:modelValue"]), [
                [_vModelCheckbox, menuUiSettings.blockedBelowCoinRate_Switch]
              ]),
              _createTextVNode("屏蔽低于此投币率的视频(?)")
            ])
          ]),
          _withDirectives(_createElementVNode("input", {
            type: "number",
            spellcheck: "false",
            "onUpdate:modelValue": $event => ((menuUiSettings.blockedBelowCoinRate) = $event)
          }, null, 8 /* PROPS */, ["onUpdate:modelValue"]), [
            [_vModelText, menuUiSettings.blockedBelowCoinRate]
          ]),
          _createElementVNode("label", null, "%")
        ]),
        _createElementVNode("div", { class: "menuOptions" }, [
          _createElementVNode("div", { class: "titleLabelLeft" }, [
            _createElementVNode("label", { title: "视频API，现在视频的分区可能不是很好确定名字，可以看日志来判断" }, [
              _withDirectives(_createElementVNode("input", {
                type: "checkbox",
                "onUpdate:modelValue": $event => ((menuUiSettings.blockedVideoPartitions_Switch) = $event)
              }, null, 8 /* PROPS */, ["onUpdate:modelValue"]), [
                [_vModelCheckbox, menuUiSettings.blockedVideoPartitions_Switch]
              ]),
              _createTextVNode("按视频分区屏蔽视频(?)")
            ])
          ]),
          _createElementVNode("div", { class: "titleLabelRight" }, [
            _createElementVNode("label", { title: "正则是什么可以问AI，你也可以理解成模糊匹配" }, [
              _withDirectives(_createElementVNode("input", {
                type: "checkbox",
                "onUpdate:modelValue": $event => ((menuUiSettings.blockedVideoPartitions_UseRegular) = $event)
              }, null, 8 /* PROPS */, ["onUpdate:modelValue"]), [
                [_vModelCheckbox, menuUiSettings.blockedVideoPartitions_UseRegular]
              ]),
              _createTextVNode("启用正则(?)")
            ])
          ]),
          _withDirectives(_createElementVNode("input", {
            type: "text",
            placeholder: "多项输入请用英文逗号间隔",
            spellcheck: "false",
            "onUpdate:modelValue": $event => ((tempInputValue.blockedVideoPartitions_Array) = $event)
          }, null, 8 /* PROPS */, ["onUpdate:modelValue"]), [
            [_vModelText, tempInputValue.blockedVideoPartitions_Array]
          ]),
          _createElementVNode("button", {
            onClick: $event => (addArrayButton(tempInputValue, menuUiSettings, 'blockedVideoPartitions_Array'))
          }, "添加", 8 /* PROPS */, ["onClick"]),
          _createElementVNode("ul", null, [
            (_openBlock(true), _createElementBlock(_Fragment, null, _renderList(menuUiSettings.blockedVideoPartitions_Array, (value, index) => {
              return (_openBlock(), _createElementBlock("li", null, [
                _createTextVNode(_toDisplayString(getDisplayText(value, index)), 1 /* TEXT */),
                _createElementVNode("button", {
                  onClick: $event => (delArrayButton(index, menuUiSettings.blockedVideoPartitions_Array))
                }, "×", 8 /* PROPS */, ["onClick"])
              ]))
            }), 256 /* UNKEYED_FRAGMENT */))
          ])
        ]),
        _createElementVNode("div", { class: "menuOptions" }, [
          _createElementVNode("div", { class: "titleLabelLeft" }, [
            _createElementVNode("label", { title: "UP主API，是拿到UP主的等级信息后判断的" }, [
              _withDirectives(_createElementVNode("input", {
                type: "checkbox",
                "onUpdate:modelValue": $event => ((menuUiSettings.blockedBelowUpLevel_Switch) = $event)
              }, null, 8 /* PROPS */, ["onUpdate:modelValue"]), [
                [_vModelCheckbox, menuUiSettings.blockedBelowUpLevel_Switch]
              ]),
              _createTextVNode("屏蔽低于此UP主等级的视频(?)")
            ])
          ]),
          _withDirectives(_createElementVNode("input", {
            type: "number",
            spellcheck: "false",
            "onUpdate:modelValue": $event => ((menuUiSettings.blockedBelowUpLevel) = $event)
          }, null, 8 /* PROPS */, ["onUpdate:modelValue"]), [
            [_vModelText, menuUiSettings.blockedBelowUpLevel]
          ]),
          _createElementVNode("label", null, "级")
        ]),
        _createElementVNode("div", { class: "menuOptions" }, [
          _createElementVNode("div", { class: "titleLabelLeft" }, [
            _createElementVNode("label", { title: "UP主API，是拿到UP主的等粉丝数后判断的" }, [
              _withDirectives(_createElementVNode("input", {
                type: "checkbox",
                "onUpdate:modelValue": $event => ((menuUiSettings.blockedBelowUpFans_Switch) = $event)
              }, null, 8 /* PROPS */, ["onUpdate:modelValue"]), [
                [_vModelCheckbox, menuUiSettings.blockedBelowUpFans_Switch]
              ]),
              _createTextVNode("屏蔽低于此UP主粉丝数的视频(?)")
            ])
          ]),
          _withDirectives(_createElementVNode("input", {
            type: "number",
            spellcheck: "false",
            "onUpdate:modelValue": $event => ((menuUiSettings.blockedBelowUpFans) = $event)
          }, null, 8 /* PROPS */, ["onUpdate:modelValue"]), [
            [_vModelText, menuUiSettings.blockedBelowUpFans]
          ]),
          _createElementVNode("label", null, "人")
        ]),
        _createElementVNode("div", { class: "menuOptions" }, [
          _createElementVNode("div", { class: "titleLabelLeft" }, [
            _createElementVNode("label", { title: "UP主API，是拿到UP主的简介后判断的" }, [
              _withDirectives(_createElementVNode("input", {
                type: "checkbox",
                "onUpdate:modelValue": $event => ((menuUiSettings.blockedUpSigns_Switch) = $event)
              }, null, 8 /* PROPS */, ["onUpdate:modelValue"]), [
                [_vModelCheckbox, menuUiSettings.blockedUpSigns_Switch]
              ]),
              _createTextVNode("按UP主简介屏蔽视频(?)")
            ])
          ]),
          _createElementVNode("div", { class: "titleLabelRight" }, [
            _createElementVNode("label", { title: "正则是什么可以问AI，你也可以理解成模糊匹配" }, [
              _withDirectives(_createElementVNode("input", {
                type: "checkbox",
                "onUpdate:modelValue": $event => ((menuUiSettings.blockedUpSigns_UseRegular) = $event)
              }, null, 8 /* PROPS */, ["onUpdate:modelValue"]), [
                [_vModelCheckbox, menuUiSettings.blockedUpSigns_UseRegular]
              ]),
              _createTextVNode("启用正则(?)")
            ])
          ]),
          _withDirectives(_createElementVNode("input", {
            type: "text",
            placeholder: "多项输入请用英文逗号间隔",
            spellcheck: "false",
            "onUpdate:modelValue": $event => ((tempInputValue.blockedUpSigns_Array) = $event)
          }, null, 8 /* PROPS */, ["onUpdate:modelValue"]), [
            [_vModelText, tempInputValue.blockedUpSigns_Array]
          ]),
          _createElementVNode("button", {
            onClick: $event => (addArrayButton(tempInputValue, menuUiSettings, 'blockedUpSigns_Array'))
          }, "添加", 8 /* PROPS */, ["onClick"]),
          _createElementVNode("ul", null, [
            (_openBlock(true), _createElementBlock(_Fragment, null, _renderList(menuUiSettings.blockedUpSigns_Array, (value, index) => {
              return (_openBlock(), _createElementBlock("li", null, [
                _createTextVNode(_toDisplayString(getDisplayText(value, index)), 1 /* TEXT */),
                _createElementVNode("button", {
                  onClick: $event => (delArrayButton(index, menuUiSettings.blockedUpSigns_Array))
                }, "×", 8 /* PROPS */, ["onClick"])
              ]))
            }), 256 /* UNKEYED_FRAGMENT */))
          ])
        ]),
        _createElementVNode("div", { class: "menuOptions" }, [
          _createElementVNode("label", { title: "评论API，极易请求过多导致拒绝" }, [
            _withDirectives(_createElementVNode("input", {
              type: "checkbox",
              "onUpdate:modelValue": $event => ((menuUiSettings.blockedFilteredCommentsVideo_Switch) = $event)
            }, null, 8 /* PROPS */, ["onUpdate:modelValue"]), [
              [_vModelCheckbox, menuUiSettings.blockedFilteredCommentsVideo_Switch]
            ]),
            _createTextVNode("屏蔽精选评论的视频(?)")
          ])
        ]),
        _createElementVNode("div", { class: "menuOptions" }, [
          _createElementVNode("div", { class: "titleLabelLeft" }, [
            _createElementVNode("label", { title: "评论API，极易请求过多导致拒绝" }, [
              _withDirectives(_createElementVNode("input", {
                type: "checkbox",
                "onUpdate:modelValue": $event => ((menuUiSettings.blockedTopComment_Switch) = $event)
              }, null, 8 /* PROPS */, ["onUpdate:modelValue"]), [
                [_vModelCheckbox, menuUiSettings.blockedTopComment_Switch]
              ]),
              _createTextVNode("按置顶评论屏蔽视频(?)")
            ])
          ]),
          _createElementVNode("div", { class: "titleLabelRight" }, [
            _createElementVNode("label", { title: "正则是什么可以问AI，你也可以理解成模糊匹配" }, [
              _withDirectives(_createElementVNode("input", {
                type: "checkbox",
                "onUpdate:modelValue": $event => ((menuUiSettings.blockedTopComment_UseRegular) = $event)
              }, null, 8 /* PROPS */, ["onUpdate:modelValue"]), [
                [_vModelCheckbox, menuUiSettings.blockedTopComment_UseRegular]
              ]),
              _createTextVNode("启用正则(?)")
            ])
          ]),
          _withDirectives(_createElementVNode("input", {
            type: "text",
            placeholder: "多项输入请用英文逗号间隔",
            spellcheck: "false",
            "onUpdate:modelValue": $event => ((tempInputValue.blockedTopComment_Array) = $event)
          }, null, 8 /* PROPS */, ["onUpdate:modelValue"]), [
            [_vModelText, tempInputValue.blockedTopComment_Array]
          ]),
          _createElementVNode("button", {
            onClick: $event => (addArrayButton(tempInputValue, menuUiSettings, 'blockedTopComment_Array'))
          }, "添加", 8 /* PROPS */, ["onClick"]),
          _createElementVNode("ul", null, [
            (_openBlock(true), _createElementBlock(_Fragment, null, _renderList(menuUiSettings.blockedTopComment_Array, (value, index) => {
              return (_openBlock(), _createElementBlock("li", null, [
                _createTextVNode(_toDisplayString(getDisplayText(value, index)), 1 /* TEXT */),
                _createElementVNode("button", {
                  onClick: $event => (delArrayButton(index, menuUiSettings.blockedTopComment_Array))
                }, "×", 8 /* PROPS */, ["onClick"])
              ]))
            }), 256 /* UNKEYED_FRAGMENT */))
          ])
        ]),
        _createElementVNode("div", { class: "menuOptions" }, [
          _createElementVNode("div", { class: "titleLabelLeft" }, [
            _createElementVNode("label", { title: "白名单，在最后进行的判断，有最高的优先级" }, [
              _withDirectives(_createElementVNode("input", {
                type: "checkbox",
                "onUpdate:modelValue": $event => ((menuUiSettings.whitelistNameOrUid_Switch) = $event)
              }, null, 8 /* PROPS */, ["onUpdate:modelValue"]), [
                [_vModelCheckbox, menuUiSettings.whitelistNameOrUid_Switch]
              ]),
              _createTextVNode("按UP名称或Uid避免屏蔽视频(?)")
            ])
          ]),
          _withDirectives(_createElementVNode("input", {
            type: "text",
            placeholder: "多项输入请用英文逗号间隔",
            spellcheck: "false",
            "onUpdate:modelValue": $event => ((tempInputValue.whitelistNameOrUid_Array) = $event)
          }, null, 8 /* PROPS */, ["onUpdate:modelValue"]), [
            [_vModelText, tempInputValue.whitelistNameOrUid_Array]
          ]),
          _createElementVNode("button", {
            onClick: $event => (addArrayButton(tempInputValue, menuUiSettings, 'whitelistNameOrUid_Array' ))
          }, "添加", 8 /* PROPS */, ["onClick"]),
          _createElementVNode("ul", null, [
            (_openBlock(true), _createElementBlock(_Fragment, null, _renderList(menuUiSettings.whitelistNameOrUid_Array, (value, index) => {
              return (_openBlock(), _createElementBlock("li", null, [
                _createTextVNode(_toDisplayString(getDisplayText(value, index)), 1 /* TEXT */),
                _createElementVNode("button", {
                  onClick: $event => (delArrayButton(index, menuUiSettings.whitelistNameOrUid_Array))
                }, "×", 8 /* PROPS */, ["onClick"])
              ]))
            }), 256 /* UNKEYED_FRAGMENT */))
          ])
        ]),
        _createElementVNode("div", { class: "menuOptions" }, [
          _createElementVNode("label", { title: "直接隐藏所有的热搜项" }, [
            _withDirectives(_createElementVNode("input", {
              type: "checkbox",
              "onUpdate:modelValue": $event => ((menuUiSettings.hideTrending_Switch) = $event)
            }, null, 8 /* PROPS */, ["onUpdate:modelValue"]), [
              [_vModelCheckbox, menuUiSettings.hideTrending_Switch]
            ]),
            _createTextVNode("隐藏搜索框的热搜内容(?)")
          ])
        ]),
        _createElementVNode("div", { class: "menuOptions" }, [
          _createElementVNode("label", { title: "不用自己重新填了，直接按你有的标题屏蔽项来屏蔽热搜项" }, [
            _withDirectives(_createElementVNode("input", {
              type: "checkbox",
              "onUpdate:modelValue": $event => ((menuUiSettings.blockedTrendingItemByTitleTag_Switch) = $event)
            }, null, 8 /* PROPS */, ["onUpdate:modelValue"]), [
              [_vModelCheckbox, menuUiSettings.blockedTrendingItemByTitleTag_Switch]
            ]),
            _createTextVNode("按已有的标题项屏蔽热搜项(?)")
          ])
        ]),
        _createElementVNode("div", { class: "menuOptions" }, [
          _createElementVNode("div", { class: "titleLabelLeft" }, [
            _createElementVNode("label", { title: "类似标题的用法，感觉不是很有必须单独做出来" }, [
              _withDirectives(_createElementVNode("input", {
                type: "checkbox",
                "onUpdate:modelValue": $event => ((menuUiSettings.blockedTrendingItem_Switch) = $event)
              }, null, 8 /* PROPS */, ["onUpdate:modelValue"]), [
                [_vModelCheckbox, menuUiSettings.blockedTrendingItem_Switch]
              ]),
              _createTextVNode("按关键字屏蔽热搜项(?)")
            ])
          ]),
          _createElementVNode("div", { class: "titleLabelRight" }, [
            _createElementVNode("label", { title: "正则是什么可以问AI，你也可以理解成模糊匹配" }, [
              _withDirectives(_createElementVNode("input", {
                type: "checkbox",
                "onUpdate:modelValue": $event => ((menuUiSettings.blockedTrendingItem_UseRegular) = $event)
              }, null, 8 /* PROPS */, ["onUpdate:modelValue"]), [
                [_vModelCheckbox, menuUiSettings.blockedTrendingItem_UseRegular]
              ]),
              _createTextVNode("启用正则(?)")
            ])
          ]),
          _withDirectives(_createElementVNode("input", {
            type: "text",
            placeholder: "多项输入请用英文逗号间隔",
            spellcheck: "false",
            "onUpdate:modelValue": $event => ((tempInputValue.blockedTrendingItem_Array) = $event)
          }, null, 8 /* PROPS */, ["onUpdate:modelValue"]), [
            [_vModelText, tempInputValue.blockedTrendingItem_Array]
          ]),
          _createElementVNode("button", {
            onClick: $event => (addArrayButton(tempInputValue, menuUiSettings, 'blockedTrendingItem_Array' ))
          }, "添加", 8 /* PROPS */, ["onClick"]),
          _createElementVNode("ul", null, [
            (_openBlock(true), _createElementBlock(_Fragment, null, _renderList(menuUiSettings.blockedTrendingItem_Array, (value, index) => {
              return (_openBlock(), _createElementBlock("li", null, [
                _createTextVNode(_toDisplayString(getDisplayText(value, index)), 1 /* TEXT */),
                _createElementVNode("button", {
                  onClick: $event => (delArrayButton(index, menuUiSettings.blockedTrendingItem_Array))
                }, "×", 8 /* PROPS */, ["onClick"])
              ]))
            }), 256 /* UNKEYED_FRAGMENT */))
          ])
        ]),
        _createElementVNode("div", { class: "menuOptions" }, [
          _createElementVNode("label", { title: "基本就是去各种广告、去直播、去综艺、去国漫、去搜索页推广之类的非投稿视频内容" }, [
            _withDirectives(_createElementVNode("input", {
              type: "checkbox",
              "onUpdate:modelValue": $event => ((menuUiSettings.hideNonVideoElements_Switch) = $event)
            }, null, 8 /* PROPS */, ["onUpdate:modelValue"]), [
              [_vModelCheckbox, menuUiSettings.hideNonVideoElements_Switch]
            ]),
            _createTextVNode("隐藏首页等页面的非视频元素(?)")
          ])
        ]),
        _createElementVNode("div", { class: "menuOptions" }, [
          _createElementVNode("label", { title: "防止你连屏蔽词都恶心" }, [
            _withDirectives(_createElementVNode("input", {
              type: "checkbox",
              "onUpdate:modelValue": $event => ((menuUiSettings.blockedOverlayOnlyDisplaysType_Switch) = $event)
            }, null, 8 /* PROPS */, ["onUpdate:modelValue"]), [
              [_vModelCheckbox, menuUiSettings.blockedOverlayOnlyDisplaysType_Switch]
            ]),
            _createTextVNode("屏蔽叠加层的提示只显示类型(?)")
          ])
        ]),
        _createElementVNode("div", { class: "menuOptions" }, [
          _createElementVNode("label", { title: "我基本不用这个，为了方便判断屏蔽效果和范围" }, [
            _withDirectives(_createElementVNode("input", {
              type: "checkbox",
              "onUpdate:modelValue": $event => ((menuUiSettings.hideVideoMode_Switch) = $event)
            }, null, 8 /* PROPS */, ["onUpdate:modelValue"]), [
              [_vModelCheckbox, menuUiSettings.hideVideoMode_Switch]
            ]),
            _createTextVNode("隐藏视频而不是使用叠加层覆盖(?)")
          ])
        ]),
        _createElementVNode("div", { class: "menuOptions" }, [
          _createElementVNode("label", { title: "启用后，菜单中的屏蔽词将显示为'屏蔽词1'、'屏蔽词2'等，不影响实际屏蔽功能和导入导出" }, [
            _withDirectives(_createElementVNode("input", {
              type: "checkbox",
              "onUpdate:modelValue": $event => ((menuUiSettings.hideBlockedWordsInMenu_Switch) = $event)
            }, null, 8 /* PROPS */, ["onUpdate:modelValue"]), [
              [_vModelCheckbox, menuUiSettings.hideBlockedWordsInMenu_Switch]
            ]),
            _createTextVNode("隐藏菜单中的屏蔽词(?)")
          ])
        ]),
        _createElementVNode("div", { class: "menuOptions" }, [
          _createElementVNode("label", { title: "你可以看到一堆的报错！" }, [
            _withDirectives(_createElementVNode("input", {
              type: "checkbox",
              "onUpdate:modelValue": $event => ((menuUiSettings.consoleOutputLog_Switch) = $event)
            }, null, 8 /* PROPS */, ["onUpdate:modelValue"]), [
              [_vModelCheckbox, menuUiSettings.consoleOutputLog_Switch]
            ]),
            _createTextVNode("控制台输出日志开关(?)")
          ])
        ])
      ]),
      _createElementVNode("div", { id: "menuButtonContainer" }, [
        _createElementVNode("button", {
          onClick: $event => (refreshButton())
        }, "读取", 8 /* PROPS */, ["onClick"]),
        _createElementVNode("button", {
          onClick: $event => (saveButton())
        }, "保存", 8 /* PROPS */, ["onClick"]),
        _createElementVNode("button", {
          onClick: $event => (closeButton())
        }, "关闭", 8 /* PROPS */, ["onClick"]),
        _createElementVNode("button", {
          onClick: $event => (exportButton())
        }, "导出", 8 /* PROPS */, ["onClick"]),
        _createElementVNode("button", {
          onClick: $event => (importButton())
        }, "导入", 8 /* PROPS */, ["onClick"]),
        _createElementVNode("button", {
          onClick: $event => (authorButton())
        }, "作者", 8 /* PROPS */, ["onClick"]),
        _createElementVNode("button", {
          onClick: $event => (supportButton())
        }, "赞助", 8 /* PROPS */, ["onClick"]),
        _createElementVNode("button", {
          onClick: $event => (toggleOverlayButton()),
          style: {"font-size":"12px","line-height":"16px"}
        }, [
          _createTextVNode(_toDisplayString(tempInputValue.overlayVisible ? '关闭' : '显示'), 1 /* TEXT */),
          _createElementVNode("br"),
          _createTextVNode("叠加层")
        ], 8 /* PROPS */, ["onClick"]),
        _withDirectives(_createElementVNode("div", { id: "alipayWeChatQrCode" }, [
          _createElementVNode("label", null, "感谢赞助，二维码暂停使用，即将跳转到爱发电")
        ], 512 /* NEED_PATCH */), [
          [_vShow, tempInputValue.QrCode_Switch]
        ]),
        _createCommentVNode(" 添加提示框 "),
        _withDirectives(_createElementVNode("div", {
          id: "blockedMenuPrompt",
          style: _normalizeStyle({ opacity: tempInputValue.promptText_Opacity })
        }, _toDisplayString(tempInputValue.promptText), 5 /* TEXT, STYLE */), [
          [_vShow, tempInputValue.promptText_Switch]
        ])
      ])
    ], 64 /* STABLE_FRAGMENT */))
  }
}
})();
